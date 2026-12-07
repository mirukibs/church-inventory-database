import type { FastifyInstance } from 'fastify';
import { operationsService } from '../../application/operations.service.js';
import {
  approveMovementSchema,
  completeMaintenanceSchema,
  createAssignmentSchema,
  createConsumableSchema,
  createIncidentSchema,
  createMaintenanceSchema,
  createMovementSchema,
  releaseAssignmentSchema,
  returnMovementSchema,
  stockMovementSchema,
  updateIncidentSchema,
} from '../../application/schemas.js';
import { MOVEMENT_STATUSES, type MovementStatus } from '../../domain/types.js';
import {
  authenticate,
  MANAGER_ROLES,
  requireRoles,
  WRITE_ROLES,
} from '../middleware/auth.middleware.js';

export async function operationsRoutes(app: FastifyInstance) {
  app.get('/api/dashboard', { preHandler: [authenticate] }, async () => {
    return operationsService.getDashboard();
  });

  // Movements
  app.get('/api/movements', { preHandler: [authenticate] }, async (request) => {
    const { status } = request.query as { status?: string };
    const validStatus = MOVEMENT_STATUSES.includes(status as MovementStatus)
      ? (status as MovementStatus)
      : undefined;
    const items = await operationsService.listMovements(validStatus);
    return { items };
  });

  app.get('/api/movements/active', { preHandler: [authenticate] }, async () => {
    const items = await operationsService.listActiveCheckouts();
    return { items };
  });

  app.post('/api/movements', { preHandler: [requireRoles(...WRITE_ROLES)] }, async (request, reply) => {
    const body = createMovementSchema.parse(request.body);
    const movement = await operationsService.createMovement(body, request.authUser!.sub, request.ip);
    return reply.status(201).send({ movement });
  });

  app.post(
    '/api/movements/:id/approve',
    { preHandler: [requireRoles(...MANAGER_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = approveMovementSchema.parse(request.body ?? {});
      const movement = await operationsService.approveMovement(
        id,
        body.authorizedByPersonId ?? null,
        request.authUser!.sub,
        request.ip,
      );
      return { movement };
    },
  );

  app.post(
    '/api/movements/:id/issue',
    { preHandler: [requireRoles(...WRITE_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const movement = await operationsService.issueMovement(id, request.authUser!.sub, request.ip);
      return { movement };
    },
  );

  app.post(
    '/api/movements/:id/cancel',
    { preHandler: [requireRoles(...WRITE_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const movement = await operationsService.cancelMovement(id, request.authUser!.sub, request.ip);
      return { movement };
    },
  );

  app.post(
    '/api/movements/:id/return',
    { preHandler: [requireRoles(...WRITE_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = returnMovementSchema.parse(request.body ?? {});
      const movement = await operationsService.returnMovement(
        id,
        body,
        request.authUser!.sub,
        request.ip,
      );
      return { movement };
    },
  );

  // Assignments
  app.get('/api/assignments', { preHandler: [authenticate] }, async (request) => {
    const { activeOnly } = request.query as { activeOnly?: string };
    const items = await operationsService.listAssignments(activeOnly === 'true');
    return { items };
  });

  app.post(
    '/api/assignments',
    { preHandler: [requireRoles(...WRITE_ROLES)] },
    async (request, reply) => {
      const body = createAssignmentSchema.parse(request.body);
      const assignment = await operationsService.assignEquipment(
        body,
        request.authUser!.sub,
        request.ip,
      );
      return reply.status(201).send({ assignment });
    },
  );

  app.post(
    '/api/assignments/:id/release',
    { preHandler: [requireRoles(...WRITE_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = releaseAssignmentSchema.parse(request.body ?? {});
      const assignment = await operationsService.releaseAssignment(
        id,
        body.conditionOnRelease ?? null,
        body.notes ?? null,
        request.authUser!.sub,
        request.ip,
      );
      return { assignment };
    },
  );

  // Maintenance
  app.get('/api/maintenance', { preHandler: [authenticate] }, async (request) => {
    const { status } = request.query as { status?: string };
    const items = await operationsService.listMaintenance(status);
    return { items };
  });

  app.post(
    '/api/maintenance',
    { preHandler: [requireRoles(...WRITE_ROLES)] },
    async (request, reply) => {
      const body = createMaintenanceSchema.parse(request.body);
      const record = await operationsService.createMaintenance(
        body,
        request.authUser!.sub,
        request.ip,
      );
      return reply.status(201).send({ maintenance: record });
    },
  );

  app.post(
    '/api/maintenance/:id/complete',
    { preHandler: [requireRoles(...WRITE_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = completeMaintenanceSchema.parse(request.body);
      const record = await operationsService.completeMaintenance(
        id,
        body,
        request.authUser!.sub,
        request.ip,
      );
      return { maintenance: record };
    },
  );

  // Incidents
  app.get('/api/incidents', { preHandler: [authenticate] }, async (request) => {
    const { status } = request.query as { status?: string };
    const items = await operationsService.listIncidents(status);
    return { items };
  });

  app.post(
    '/api/incidents',
    { preHandler: [requireRoles(...WRITE_ROLES)] },
    async (request, reply) => {
      const body = createIncidentSchema.parse(request.body);
      const incident = await operationsService.createIncident(
        body,
        request.authUser!.sub,
        request.ip,
      );
      return reply.status(201).send({ incident });
    },
  );

  app.patch(
    '/api/incidents/:id',
    { preHandler: [requireRoles(...WRITE_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = updateIncidentSchema.parse(request.body);
      const incident = await operationsService.updateIncident(
        id,
        body,
        request.authUser!.sub,
        request.ip,
      );
      return { incident };
    },
  );

  // Consumables & Stock Movements
  app.get('/api/consumables', { preHandler: [authenticate] }, async (request) => {
    const { lowStockOnly } = request.query as { lowStockOnly?: string };
    const items = await operationsService.listConsumables(lowStockOnly === 'true');
    return { items };
  });

  app.get('/api/consumables/:id/movements', { preHandler: [authenticate] }, async (request) => {
    const { id } = request.params as { id: string };
    const items = await operationsService.listStockMovements(id);
    return { items };
  });

  app.post(
    '/api/consumables',
    { preHandler: [requireRoles(...WRITE_ROLES)] },
    async (request, reply) => {
      const body = createConsumableSchema.parse(request.body);
      const consumable = await operationsService.createConsumable(
        body,
        request.authUser!.sub,
        request.ip,
      );
      return reply.status(201).send({ consumable });
    },
  );

  app.post(
    '/api/consumables/:id/movements',
    { preHandler: [requireRoles(...WRITE_ROLES)] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = stockMovementSchema.parse(request.body);
      const consumable = await operationsService.recordStockMovement(
        id,
        body,
        request.authUser!.sub,
        request.ip,
      );
      return reply.status(201).send({ consumable });
    },
  );

  // Audit Log
  app.get('/api/audit-logs', { preHandler: [authenticate] }, async (request) => {
    const { limit, equipmentId } = request.query as { limit?: string; equipmentId?: string };
    const parsedLimit = Math.min(Math.max(Number(limit ?? 100) || 100, 1), 500);
    const items = await operationsService.listAuditLogs(parsedLimit, equipmentId);
    return { items };
  });
}

