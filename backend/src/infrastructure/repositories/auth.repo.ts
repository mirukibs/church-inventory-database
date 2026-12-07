import { query, withTransaction } from '../db.js';
import type { AuthUser, UserRole } from '../../domain/types.js';

export interface UserRow {
  user_id: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: UserRole;
  department_id: string | null;
  department_name?: string | null;
  person_id: string | null;
  is_active: boolean;
  created_at: string;
}

export interface RefreshTokenRow {
  token_id: string;
  user_id: string;
  token_hash: string;
  family_id: string;
  expires_at: string;
  revoked_at: string | null;
  replaced_by_token_id: string | null;
}

export function mapUserRow(row: UserRow): AuthUser {
  return {
    userId: row.user_id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    departmentId: row.department_id,
    personId: row.person_id,
    isActive: row.is_active,
  };
}

export const authRepo = {
  async findUserByEmail(email: string): Promise<UserRow | null> {
    const rows = await query<UserRow>(
      `SELECT user_id, email, password_hash, full_name, role, department_id, person_id, is_active, created_at
       FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email],
    );
    return rows[0] ?? null;
  },

  async findUserById(userId: string): Promise<UserRow | null> {
    const rows = await query<UserRow>(
      `SELECT user_id, email, password_hash, full_name, role, department_id, person_id, is_active, created_at
       FROM users WHERE user_id = $1 LIMIT 1`,
      [userId],
    );
    return rows[0] ?? null;
  },

  async createRefreshToken(params: {
    userId: string;
    tokenHash: string;
    familyId: string;
    expiresAt: Date;
  }): Promise<string> {
    const rows = await query<{ token_id: string }>(
      `INSERT INTO refresh_tokens (user_id, token_hash, family_id, expires_at)
       VALUES ($1, $2, $3, $4)
       RETURNING token_id`,
      [params.userId, params.tokenHash, params.familyId, params.expiresAt],
    );
    return rows[0].token_id;
  },

  async findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRow | null> {
    const rows = await query<RefreshTokenRow>(
      `SELECT token_id, user_id, token_hash, family_id, expires_at, revoked_at, replaced_by_token_id
       FROM refresh_tokens WHERE token_hash = $1 LIMIT 1`,
      [tokenHash],
    );
    return rows[0] ?? null;
  },

  async rotateRefreshToken(params: {
    oldTokenId: string;
    userId: string;
    newTokenHash: string;
    familyId: string;
    expiresAt: Date;
  }): Promise<string> {
    return withTransaction(async (client) => {
      const inserted = await client.query<{ token_id: string }>(
        `INSERT INTO refresh_tokens (user_id, token_hash, family_id, expires_at)
         VALUES ($1, $2, $3, $4)
         RETURNING token_id`,
        [params.userId, params.newTokenHash, params.familyId, params.expiresAt],
      );
      const newTokenId = inserted.rows[0].token_id;

      await client.query(
        `UPDATE refresh_tokens
         SET revoked_at = NOW(), replaced_by_token_id = $2
         WHERE token_id = $1 AND revoked_at IS NULL`,
        [params.oldTokenId, newTokenId],
      );
      return newTokenId;
    });
  },

  async revokeTokenFamily(familyId: string): Promise<void> {
    await query(
      `UPDATE refresh_tokens SET revoked_at = NOW() WHERE family_id = $1 AND revoked_at IS NULL`,
      [familyId],
    );
  },

  async revokeTokenByHash(tokenHash: string): Promise<void> {
    await query(
      `UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL`,
      [tokenHash],
    );
  },

  async listUsers(): Promise<Omit<UserRow, 'password_hash'>[]> {
    return query(
      `SELECT u.user_id, u.email, u.full_name, u.role, u.department_id, d.name AS department_name,
              u.person_id, u.is_active, u.created_at
       FROM users u
       LEFT JOIN departments d ON d.department_id = u.department_id
       ORDER BY u.created_at DESC`,
    );
  },

  async createUser(params: {
    email: string;
    passwordHash: string;
    fullName: string;
    role: UserRole;
    departmentId: string | null;
    personId: string | null;
  }): Promise<Omit<UserRow, 'password_hash'>> {
    const rows = await query<Omit<UserRow, 'password_hash'>>(
      `INSERT INTO users (email, password_hash, full_name, role, department_id, person_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING user_id, email, full_name, role, department_id, person_id, is_active, created_at`,
      [
        params.email.toLowerCase(),
        params.passwordHash,
        params.fullName,
        params.role,
        params.departmentId,
        params.personId,
      ],
    );
    return rows[0];
  },

  async updateUser(
    userId: string,
    patch: { role?: UserRole; departmentId?: string | null; isActive?: boolean; fullName?: string },
  ): Promise<Omit<UserRow, 'password_hash'> | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (patch.role !== undefined) {
      fields.push(`role = $${idx++}`);
      values.push(patch.role);
    }
    if (patch.departmentId !== undefined) {
      fields.push(`department_id = $${idx++}`);
      values.push(patch.departmentId);
    }
    if (patch.isActive !== undefined) {
      fields.push(`is_active = $${idx++}`);
      values.push(patch.isActive);
    }
    if (patch.fullName !== undefined) {
      fields.push(`full_name = $${idx++}`);
      values.push(patch.fullName);
    }

    if (fields.length === 0) return null;
    values.push(userId);

    const rows = await query<Omit<UserRow, 'password_hash'>>(
      `UPDATE users SET ${fields.join(', ')}
       WHERE user_id = $${idx}
       RETURNING user_id, email, full_name, role, department_id, person_id, is_active, created_at`,
      values,
    );
    return rows[0] ?? null;
  },
};

