import { Pool, PoolClient } from 'pg';
import { config } from './config.js';
import { mapPgError } from './pg-error-mapper.js';

export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

export async function query<T = Record<string, unknown>>(
  text: string,
  params?: unknown[],
): Promise<T[]> {
  try {
    const result = await pool.query(text, params);
    return result.rows as T[];
  } catch (err) {
    throw mapPgError(err);
  }
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw mapPgError(err);
  } finally {
    client.release();
  }
}

export async function withActorTransaction<T>(
  actorUserId: string | null,
  clientIp: string | null,
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return withTransaction(async (client) => {
    await client.query(
      `SELECT set_config('app.current_user_id', $1, true), set_config('app.client_ip', $2, true)`,
      [actorUserId ?? '', clientIp ?? ''],
    );
    return fn(client);
  });
}

export function escapeIlikePattern(raw: string): string {
  return raw.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

