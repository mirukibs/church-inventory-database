import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { config } from './infrastructure/config.js';
import { pool } from './infrastructure/db.js';
import { errorHandler } from './presentation/middleware/error-handler.js';
import { authRoutes } from './presentation/routes/auth.routes.js';
import { equipmentRoutes } from './presentation/routes/equipment.routes.js';
import { operationsRoutes } from './presentation/routes/operations.routes.js';
import { referenceRoutes } from './presentation/routes/reference.routes.js';

export async function buildApp() {
  const app = Fastify({
    logger: config.nodeEnv !== 'test',
    bodyLimit: 256 * 1024,
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
  });

  await app.register(cors, {
    origin: config.corsOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  });

  await app.register(cookie);

  await app.register(rateLimit, {
    max: 180,
    timeWindow: '1 minute',
  });

  app.setErrorHandler(errorHandler);

  app.get('/api/health', async (_request, reply) => {
    try {
      await pool.query('SELECT 1');
      return { status: 'ok', database: 'connected' };
    } catch {
      return reply.status(503).send({ status: 'degraded', database: 'disconnected' });
    }
  });

  await app.register(authRoutes);
  await app.register(equipmentRoutes);
  await app.register(operationsRoutes);
  await app.register(referenceRoutes);

  return app;
}

