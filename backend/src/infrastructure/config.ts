import 'dotenv/config';

const nodeEnv = process.env.NODE_ENV ?? 'development';

function requireSecret(name: string, fallback: string): string {
  const val = process.env[name];
  if (val && val.length >= 16) return val;
  if (nodeEnv === 'production') {
    throw new Error(`Missing or weak required secret environment variable: ${name}`);
  }
  return fallback;
}

export const config = {
  nodeEnv,
  port: Number(process.env.PORT ?? 4000),
  host: process.env.HOST ?? '0.0.0.0',
  databaseUrl:
    process.env.DATABASE_URL ??
    'postgresql://inventory_admin:inventory_password@localhost:5435/church_inventory',
  jwtAccessSecret: requireSecret(
    'JWT_ACCESS_SECRET',
    'dev_access_secret_change_me_in_production_64chars',
  ),
  accessTokenTtlSeconds: Number(process.env.ACCESS_TOKEN_TTL_SECONDS ?? 900),
  refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 7),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
};

