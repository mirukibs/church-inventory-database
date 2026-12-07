import type { FastifyInstance, FastifyReply } from 'fastify';
import { config } from '../../infrastructure/config.js';
import { authService } from '../../application/auth.service.js';
import { createUserSchema, loginSchema, updateUserSchema } from '../../application/schemas.js';
import { authenticate, requireRoles } from '../middleware/auth.middleware.js';

const REFRESH_COOKIE_NAME = 'refresh_token';

function setRefreshCookie(reply: FastifyReply, token: string) {
  reply.setCookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'strict',
    path: '/api/auth',
    maxAge: config.refreshTokenTtlDays * 24 * 60 * 60,
  });
}

export async function authRoutes(app: FastifyInstance) {
  app.post(
    '/api/auth/login',
    {
      config: {
        rateLimit: { max: 10, timeWindow: '1 minute' },
      },
    },
    async (request, reply) => {
      const body = loginSchema.parse(request.body);
      const { accessToken, refreshToken, user } = await authService.login(
        body.email,
        body.password,
      );
      setRefreshCookie(reply, refreshToken);
      return reply.send({ accessToken, user });
    },
  );

  app.post('/api/auth/refresh', async (request, reply) => {
    const rawCookie = request.cookies[REFRESH_COOKIE_NAME];
    const { accessToken, refreshToken, user } = await authService.refresh(rawCookie);
    setRefreshCookie(reply, refreshToken);
    return reply.send({ accessToken, user });
  });

  app.post('/api/auth/logout', async (request, reply) => {
    const rawCookie = request.cookies[REFRESH_COOKIE_NAME];
    await authService.logout(rawCookie);
    reply.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
    return reply.send({ ok: true });
  });

  app.get('/api/auth/me', { preHandler: [authenticate] }, async (request) => {
    const user = await authService.getMe(request.authUser!.sub);
    return { user };
  });

  app.get('/api/users', { preHandler: [requireRoles('ADMIN', 'AUDITOR')] }, async () => {
    const users = await authService.listUsers();
    return { items: users };
  });

  app.post('/api/users', { preHandler: [requireRoles('ADMIN')] }, async (request, reply) => {
    const body = createUserSchema.parse(request.body);
    const created = await authService.createUser(body);
    return reply.status(201).send({ user: created });
  });

  app.patch('/api/users/:id', { preHandler: [requireRoles('ADMIN')] }, async (request) => {
    const { id } = request.params as { id: string };
    const body = updateUserSchema.parse(request.body);
    const updated = await authService.updateUser(request.authUser!.sub, id, body);
    return { user: updated };
  });
}

