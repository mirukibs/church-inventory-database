import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import type { UserRole } from '../domain/types.js';
import { UnauthorizedError } from '../domain/errors.js';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  departmentId: string | null;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, config.jwtAccessSecret, {
    expiresIn: config.accessTokenTtlSeconds,
    issuer: 'church-inventory-api',
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, config.jwtAccessSecret, {
      issuer: 'church-inventory-api',
    });
    return decoded as AccessTokenPayload;
  } catch {
    throw new UnauthorizedError('Invalid or expired access token');
  }
}

export function generateRefreshToken(): { raw: string; hash: string } {
  const raw = crypto.randomBytes(48).toString('hex');
  return { raw, hash: hashRefreshToken(raw) };
}

export function hashRefreshToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

