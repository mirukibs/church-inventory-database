import type { FastifyInstance } from 'fastify';
import { referenceRepo } from '../../infrastructure/repositories/reference.repo.js';
import {
  createCategorySchema,
  createDepartmentSchema,
  createLocationSchema,
  createPersonSchema,
} from '../../application/schemas.js';
import { authenticate, MANAGER_ROLES, requireRoles, WRITE_ROLES } from '../middleware/auth.middleware.js';

export async function referenceRoutes(app: FastifyInstance) {
  app.get('/api/locations', { preHandler: [authenticate] }, async () => {
    const items = await referenceRepo.listLocations();
    return { items };
  });

  app.post('/api/locations', { preHandler: [requireRoles(...MANAGER_ROLES)] }, async (request, reply) => {
    const body = createLocationSchema.parse(request.body);
    const location = await referenceRepo.createLocation(body);
    return reply.status(201).send({ location });
  });

  app.get('/api/departments', { preHandler: [authenticate] }, async () => {
    const items = await referenceRepo.listDepartments();
    return { items };
  });

  app.post('/api/departments', { preHandler: [requireRoles(...MANAGER_ROLES)] }, async (request, reply) => {
    const body = createDepartmentSchema.parse(request.body);
    const department = await referenceRepo.createDepartment(body);
    return reply.status(201).send({ department });
  });

  app.get('/api/categories', { preHandler: [authenticate] }, async () => {
    const items = await referenceRepo.listCategories();
    return { items };
  });

  app.post('/api/categories', { preHandler: [requireRoles(...WRITE_ROLES)] }, async (request, reply) => {
    const body = createCategorySchema.parse(request.body);
    const category = await referenceRepo.createCategory(body);
    return reply.status(201).send({ category });
  });

  app.get('/api/people', { preHandler: [authenticate] }, async () => {
    const items = await referenceRepo.listPeople();
    return { items };
  });

  app.post('/api/people', { preHandler: [requireRoles(...WRITE_ROLES)] }, async (request, reply) => {
    const body = createPersonSchema.parse(request.body);
    const person = await referenceRepo.createPerson(body);
    return reply.status(201).send({ person });
  });
}

