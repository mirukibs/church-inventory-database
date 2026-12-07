import type { FastifyInstance } from 'fastify';
import { equipmentService } from '../../application/equipment.service.js';
import {
  bulkEquipmentSchema,
  createEquipmentSchema,
  equipmentFilterSchema,
  retireEquipmentSchema,
  updateEquipmentSchema,
} from '../../application/schemas.js';
import {
  authenticate,
  MANAGER_ROLES,
  requireRoles,
  WRITE_ROLES,
} from '../middleware/auth.middleware.js';

export async function equipmentRoutes(app: FastifyInstance) {
  app.get('/api/equipment', { preHandler: [authenticate] }, async (request) => {
    const filter = equipmentFilterSchema.parse(request.query);
    return equipmentService.list(filter);
  });

  app.get('/api/equipment/next-asset-number', { preHandler: [authenticate] }, async () => {
    const assetNumber = await equipmentService.nextAssetNumber();
    return { assetNumber };
  });

  app.get('/api/equipment/export.csv', { preHandler: [authenticate] }, async (_request, reply) => {
    const csv = await equipmentService.exportCsv();
    return reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', 'attachment; filename="church-equipment-register.csv"')
      .send(csv);
  });

  app.get('/api/equipment/:id', { preHandler: [authenticate] }, async (request) => {
    const { id } = request.params as { id: string };
    return equipmentService.getDetail(id);
  });

  app.post('/api/equipment', { preHandler: [requireRoles(...WRITE_ROLES)] }, async (request, reply) => {
    const body = createEquipmentSchema.parse(request.body);
    const created = await equipmentService.create(body, request.authUser!.sub, request.ip);
    return reply.status(201).send({ equipment: created });
  });

  app.patch('/api/equipment/:id', { preHandler: [requireRoles(...WRITE_ROLES)] }, async (request) => {
    const { id } = request.params as { id: string };
    const body = updateEquipmentSchema.parse(request.body);
    const updated = await equipmentService.update(id, body, request.authUser!.sub, request.ip);
    return { equipment: updated };
  });

  app.post('/api/equipment/bulk', { preHandler: [requireRoles(...WRITE_ROLES)] }, async (request) => {
    const body = bulkEquipmentSchema.parse(request.body);
    return equipmentService.bulkUpdate(
      body.equipmentIds,
      {
        locationId: body.locationId,
        departmentId: body.departmentId,
        status: body.status,
        condition: body.condition,
      },
      request.authUser!.sub,
      request.ip,
    );
  });

  app.post(
    '/api/equipment/:id/retire',
    { preHandler: [requireRoles(...MANAGER_ROLES)] },
    async (request) => {
      const { id } = request.params as { id: string };
      const body = retireEquipmentSchema.parse(request.body);
      const equipment = await equipmentService.retire(
        id,
        body.targetStatus,
        body.reason,
        request.authUser!.sub,
        request.ip,
      );
      return { equipment };
    },
  );
}

