import type { FastifyReply, FastifyRequest } from 'fastify';
import { ForbiddenError, UnauthorizedError } from '../../domain/errors.js';
import type { UserRole } from '../../domain/types.js';
import { verifyAccessToken, type AccessTokenPayload } from '../../infrastructure/token.service.js';

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AccessTokenPayload;
  }
}

export async function authenticate(request: FastifyRequest): Promise<void> {
  const header = request.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing Bearer authorization header');
  }
  const token = header.slice(7).trim();
  if (!token) {
    throw new UnauthorizedError('Empty Bearer token');
  }
  request.authUser = verifyAccessToken(token);
}

export function requireRoles(...allowedRoles: UserRole[]) {
  return async (request: FastifyRequest, _reply: FastifyReply): Promise<void> => {
    await authenticate(request);
    if (!request.authUser || !allowedRoles.includes(request.authUser.role)) {
      throw new ForbiddenError('Insufficient role permissions for this operation');
    }
  };
}

export const WRITE_ROLES: UserRole[] = [
  'ADMIN',
  'INVENTORY_MANAGER',
  'DEPARTMENT_LEAD',
  'STOREKEEPER',
];

export const MANAGER_ROLES: UserRole[] = ['ADMIN', 'INVENTORY_MANAGER', 'DEPARTMENT_LEAD'];

