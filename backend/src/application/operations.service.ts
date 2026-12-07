import { NotFoundError, ValidationError } from '../domain/errors.js';
import type { Condition, MovementStatus, MovementType } from '../domain/types.js';
import { operationsRepo } from '../infrastructure/repositories/operations.repo.js';

export const operationsService = {
  getDashboard() {
    return operationsRepo.getDashboard();
  },

  listMovements(status?: MovementStatus) {
    return operationsRepo.listMovements(status);
  },

  listActiveCheckouts() {
    return operationsRepo.listActiveCheckouts();
  },

  createMovement(
    input: {
      equipmentId: string;
      movementType: MovementType;
      fromLocationId?: string | null;
      toLocationId?: string | null;
      destinationName?: string | null;
      movedByPersonId: string;
      authorizedByPersonId?: string | null;
      purpose?: string | null;
      checkoutDate?: string | null;
      expectedReturnDate?: string | null;
      notes?: string | null;
    },
    actorUserId: string,
    clientIp: string | null,
  ) {
    if (input.movementType === 'INTERNAL_TRANSFER' && !input.toLocationId) {
      throw new ValidationError('Internal transfers require a destination location.');
    }
    if (
      input.movementType === 'EXTERNAL_CHECKOUT' &&
      !input.toLocationId &&
      (!input.destinationName || input.destinationName.trim() === '')
    ) {
      throw new ValidationError('External checkouts require a destination name or location.');
    }
    return operationsRepo.createMovement(input, actorUserId, clientIp);
  },

  async approveMovement(
    movementId: string,
    authorizedByPersonId: string | null,
    actorUserId: string,
    clientIp: string | null,
  ) {
    const updated = await operationsRepo.approveBorrowRequest(
      movementId,
      authorizedByPersonId,
      actorUserId,
      clientIp,
    );
    if (!updated) throw new NotFoundError('Pending borrow request', movementId);
    return updated;
  },

  async issueMovement(movementId: string, actorUserId: string, clientIp: string | null) {
    const updated = await operationsRepo.issueApprovedRequest(movementId, actorUserId, clientIp);
    if (!updated) throw new NotFoundError('Approvable movement request', movementId);
    return updated;
  },

  async cancelMovement(movementId: string, actorUserId: string, clientIp: string | null) {
    const updated = await operationsRepo.cancelMovement(movementId, actorUserId, clientIp);
    if (!updated) throw new NotFoundError('Cancellable movement request', movementId);
    return updated;
  },

  returnMovement(
    movementId: string,
    input: { conditionIn?: Condition; returnLocationId?: string | null; notes?: string | null },
    actorUserId: string,
    clientIp: string | null,
  ) {
    return operationsRepo.returnMovement(movementId, input, actorUserId, clientIp);
  },

  listAssignments(activeOnly: boolean) {
    return operationsRepo.listAssignments(activeOnly);
  },

  assignEquipment(
    input: {
      equipmentId: string;
      departmentId: string;
      custodianPersonId?: string | null;
      notes?: string | null;
    },
    actorUserId: string,
    clientIp: string | null,
  ) {
    return operationsRepo.assignEquipment(input, actorUserId, clientIp);
  },

  async releaseAssignment(
    assignmentId: string,
    conditionOnRelease: Condition | null,
    notes: string | null,
    actorUserId: string,
    clientIp: string | null,
  ) {
    const released = await operationsRepo.releaseAssignment(
      assignmentId,
      conditionOnRelease,
      notes,
      actorUserId,
      clientIp,
    );
    if (!released) throw new NotFoundError('Active assignment', assignmentId);
    return released;
  },

  listMaintenance(status?: string) {
    return operationsRepo.listMaintenance(status);
  },

  async createMaintenance(
    input: Parameters<typeof operationsRepo.createMaintenance>[0],
    actorUserId: string,
    clientIp: string | null,
  ) {
    const rec = await operationsRepo.createMaintenance(input, actorUserId, clientIp);
    if (!rec) throw new NotFoundError('Equipment', input.equipmentId);
    return rec;
  },

  async completeMaintenance(
    maintenanceId: string,
    input: Parameters<typeof operationsRepo.completeMaintenance>[1],
    actorUserId: string,
    clientIp: string | null,
  ) {
    const rec = await operationsRepo.completeMaintenance(maintenanceId, input, actorUserId, clientIp);
    if (!rec) throw new NotFoundError('Open maintenance record', maintenanceId);
    return rec;
  },

  listIncidents(status?: string) {
    return operationsRepo.listIncidents(status);
  },

  createIncident(
    input: Parameters<typeof operationsRepo.createIncident>[0],
    actorUserId: string,
    clientIp: string | null,
  ) {
    return operationsRepo.createIncident(input, actorUserId, clientIp);
  },

  async updateIncident(
    incidentId: string,
    patch: Parameters<typeof operationsRepo.updateIncident>[1],
    actorUserId: string,
    clientIp: string | null,
  ) {
    const rec = await operationsRepo.updateIncident(incidentId, patch, actorUserId, clientIp);
    if (!rec) throw new NotFoundError('Incident report', incidentId);
    return rec;
  },

  listConsumables(lowStockOnly: boolean) {
    return operationsRepo.listConsumables(lowStockOnly);
  },

  listStockMovements(consumableId: string) {
    return operationsRepo.listStockMovements(consumableId);
  },

  createConsumable(
    input: Parameters<typeof operationsRepo.createConsumable>[0],
    actorUserId: string,
    clientIp: string | null,
  ) {
    return operationsRepo.createConsumable(input, actorUserId, clientIp);
  },

  recordStockMovement(
    consumableId: string,
    input: Parameters<typeof operationsRepo.recordStockMovement>[1],
    actorUserId: string,
    clientIp: string | null,
  ) {
    return operationsRepo.recordStockMovement(consumableId, input, actorUserId, clientIp);
  },

  listAuditLogs(limit: number, equipmentId?: string) {
    return operationsRepo.listAuditLogs(limit, equipmentId);
  },
};

