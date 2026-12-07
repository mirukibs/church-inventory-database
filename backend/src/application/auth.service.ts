import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { config } from '../infrastructure/config.js';
import { authRepo, mapUserRow } from '../infrastructure/repositories/auth.repo.js';
import {
  generateRefreshToken,
  hashRefreshToken,
  signAccessToken,
} from '../infrastructure/token.service.js';
import { ForbiddenError, NotFoundError, UnauthorizedError } from '../domain/errors.js';
import type { AuthUser, UserRole } from '../domain/types.js';

function refreshExpiryDate(): Date {
  return new Date(Date.now() + config.refreshTokenTtlDays * 24 * 60 * 60 * 1000);
}

export const authService = {
  async login(email: string, password: string) {
    const userRow = await authRepo.findUserByEmail(email.trim());
    if (!userRow || !userRow.is_active) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const valid = await bcrypt.compare(password, userRow.password_hash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const user = mapUserRow(userRow);
    const accessToken = signAccessToken({
      sub: user.userId,
      email: user.email,
      role: user.role,
      departmentId: user.departmentId,
    });

    const refresh = generateRefreshToken();
    await authRepo.createRefreshToken({
      userId: user.userId,
      tokenHash: refresh.hash,
      familyId: crypto.randomUUID(),
      expiresAt: refreshExpiryDate(),
    });

    return { accessToken, refreshToken: refresh.raw, user };
  },

  async refresh(rawToken: string | undefined) {
    if (!rawToken) {
      throw new UnauthorizedError('Refresh token cookie is missing');
    }

    const hash = hashRefreshToken(rawToken);
    const record = await authRepo.findRefreshTokenByHash(hash);
    if (!record) {
      throw new UnauthorizedError('Invalid refresh token');
    }

    // Reuse detection: if an already-revoked token is replayed, revoke the entire session family
    if (record.revoked_at) {
      await authRepo.revokeTokenFamily(record.family_id);
      throw new UnauthorizedError('Refresh token reuse detected. Please log in again.');
    }

    if (new Date(record.expires_at).getTime() <= Date.now()) {
      await authRepo.revokeTokenByHash(hash);
      throw new UnauthorizedError('Refresh token expired. Please log in again.');
    }

    const userRow = await authRepo.findUserById(record.user_id);
    if (!userRow || !userRow.is_active) {
      await authRepo.revokeTokenFamily(record.family_id);
      throw new UnauthorizedError('User account is inactive');
    }

    const user = mapUserRow(userRow);
    const accessToken = signAccessToken({
      sub: user.userId,
      email: user.email,
      role: user.role,
      departmentId: user.departmentId,
    });

    const next = generateRefreshToken();
    await authRepo.rotateRefreshToken({
      oldTokenId: record.token_id,
      userId: user.userId,
      newTokenHash: next.hash,
      familyId: record.family_id,
      expiresAt: refreshExpiryDate(),
    });

    return { accessToken, refreshToken: next.raw, user };
  },

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    await authRepo.revokeTokenByHash(hashRefreshToken(rawToken));
  },

  async getMe(userId: string): Promise<AuthUser> {
    const row = await authRepo.findUserById(userId);
    if (!row || !row.is_active) {
      throw new UnauthorizedError('User account not found or inactive');
    }
    return mapUserRow(row);
  },

  async listUsers() {
    return authRepo.listUsers();
  },

  async createUser(input: {
    email: string;
    password: string;
    fullName: string;
    role: UserRole;
    departmentId?: string | null;
    personId?: string | null;
  }) {
    const passwordHash = await bcrypt.hash(input.password, 10);
    return authRepo.createUser({
      email: input.email,
      passwordHash,
      fullName: input.fullName,
      role: input.role,
      departmentId: input.departmentId ?? null,
      personId: input.personId ?? null,
    });
  },

  async updateUser(
    actorUserId: string,
    targetUserId: string,
    patch: { role?: UserRole; departmentId?: string | null; isActive?: boolean; fullName?: string },
  ) {
    if (actorUserId === targetUserId && patch.isActive === false) {
      throw new ForbiddenError('Administrators cannot deactivate their own account.');
    }
    const updated = await authRepo.updateUser(targetUserId, patch);
    if (!updated) throw new NotFoundError('User', targetUserId);
    return updated;
  },
};

