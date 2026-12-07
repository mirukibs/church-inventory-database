import { AssetNumber, MoneyTzs, validateQuantityInvariant } from '../domain/value-objects.js';
import { NotFoundError, ValidationError } from '../domain/errors.js';
import {
  equipmentRepo,
  type CreateEquipmentInput,
  type EquipmentFilter,
} from '../infrastructure/repositories/equipment.repo.js';
import type { Condition, EquipmentStatus } from '../domain/types.js';

export const equipmentService = {
  async nextAssetNumber() {
    return equipmentRepo.nextAssetNumber();
  },

  async list(filter: EquipmentFilter) {
    return equipmentRepo.list(filter);
  },

  async exportCsv(): Promise<string> {
    const rows = (await equipmentRepo.listAllForExport()) as Record<string, unknown>[];
    const headers = [
      'asset_number',
      'asset_tag',
      'equipment_name',
      'parent_category_name',
      'category_name',
      'brand',
      'model',
      'serial_number',
      'tracking_method',
      'quantity',
      'condition',
      'status',
      'ownership',
      'department_name',
      'location_name',
      'custodian_name',
      'owner_name',
      'acquisition_source',
      'purchase_price_tzs',
      'purchase_date',
      'warranty_expiry_date',
    ];
    const escapeCsv = (val: unknown) => {
      if (val === null || val === undefined) return '';
      const str = String(val);
      if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const lines = [headers.join(',')];
    for (const row of rows) {
      lines.push(headers.map((h) => escapeCsv(row[h])).join(','));
    }
    return lines.join('\n');
  },

  async getDetail(equipmentId: string) {
    const equipment = await equipmentRepo.findById(equipmentId);
    if (!equipment) {
      throw new NotFoundError('Equipment', equipmentId);
    }
    const timeline = await equipmentRepo.getTimeline(equipmentId);
    return { equipment, timeline };
  },

  async create(input: CreateEquipmentInput, actorUserId: string, clientIp: string | null) {
    if (input.assetNumber) {
      input.assetNumber = AssetNumber.create(input.assetNumber).value;
    }
    validateQuantityInvariant(input.trackingMethod, input.quantity);
    if (input.purchasePriceTzs !== undefined && input.purchasePriceTzs !== null) {
      input.purchasePriceTzs = MoneyTzs.create(input.purchasePriceTzs).amount;
    }
    return equipmentRepo.create(input, actorUserId, clientIp);
  },

  async update(
    equipmentId: string,
    patch: Partial<CreateEquipmentInput>,
    actorUserId: string,
    clientIp: string | null,
  ) {
    const existing = (await equipmentRepo.findById(equipmentId)) as Record<string, unknown> | null;
    if (!existing) {
      throw new NotFoundError('Equipment', equipmentId);
    }

    const nextTracking = (patch.trackingMethod ?? existing.tracking_method) as 'INDIVIDUAL' | 'QUANTITY';
    const nextQty = (patch.quantity ?? existing.quantity) as number;
    validateQuantityInvariant(nextTracking, nextQty);

    if (patch.purchasePriceTzs !== undefined && patch.purchasePriceTzs !== null) {
      patch.purchasePriceTzs = MoneyTzs.create(patch.purchasePriceTzs).amount;
    }

    const updated = await equipmentRepo.update(equipmentId, patch, actorUserId, clientIp);
    if (!updated) throw new NotFoundError('Equipment', equipmentId);
    return updated;
  },

  async bulkUpdate(
    equipmentIds: string[],
    patch: { locationId?: string | null; departmentId?: string | null; status?: EquipmentStatus; condition?: Condition },
    actorUserId: string,
    clientIp: string | null,
  ) {
    if (
      patch.locationId === undefined &&
      patch.departmentId === undefined &&
      patch.status === undefined &&
      patch.condition === undefined
    ) {
      throw new ValidationError('Select at least one field to update in bulk.');
    }
    const updatedCount = await equipmentRepo.bulkUpdate(equipmentIds, patch, actorUserId, clientIp);
    return { updatedCount };
  },

  async retire(
    equipmentId: string,
    targetStatus: 'RETIRED' | 'DISPOSED',
    reason: string,
    actorUserId: string,
    clientIp: string | null,
  ) {
    const retired = await equipmentRepo.retire(equipmentId, targetStatus, reason, actorUserId, clientIp);
    if (!retired) throw new NotFoundError('Equipment', equipmentId);
    return retired;
  },
};

