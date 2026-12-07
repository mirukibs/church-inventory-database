import { escapeIlikePattern, query, withActorTransaction } from '../db.js';
import type {
  AcquisitionSource,
  Condition,
  EquipmentStatus,
  Ownership,
  TrackingMethod,
} from '../../domain/types.js';

export interface EquipmentFilter {
  search?: string;
  departmentId?: string;
  categoryId?: string;
  locationId?: string;
  condition?: Condition;
  status?: EquipmentStatus;
  ownership?: Ownership;
  includeDisposed?: boolean;
  page: number;
  limit: number;
}

export interface CreateEquipmentInput {
  assetNumber?: string;
  assetTag?: string | null;
  serialNumber?: string | null;
  equipmentName: string;
  categoryId: string;
  brand?: string | null;
  model?: string | null;
  specifications?: string | null;
  trackingMethod: TrackingMethod;
  quantity: number;
  condition: Condition;
  status?: EquipmentStatus | null;
  ownership: Ownership;
  ownerPersonId?: string | null;
  departmentId?: string | null;
  custodianPersonId?: string | null;
  locationId?: string | null;
  acquisitionSource: AcquisitionSource;
  supplierOrDonor?: string | null;
  invoiceReference?: string | null;
  fundingSource?: string | null;
  purchasePriceTzs?: number | null;
  purchaseDate?: string | null;
  warrantyExpiryDate?: string | null;
  notes?: string | null;
}

export const equipmentRepo = {
  async nextAssetNumber(): Promise<string> {
    const rows = await query<{ asset_number: string }>(`SELECT fn_next_asset_number() AS asset_number`);
    return rows[0].asset_number;
  },

  async list(filter: EquipmentFilter) {
    const conditions: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    if (!filter.includeDisposed && !filter.status) {
      conditions.push(`(status IS DISTINCT FROM 'DISPOSED')`);
    }
    if (filter.search && filter.search.trim() !== '') {
      const escaped = `%${escapeIlikePattern(filter.search.trim())}%`;
      conditions.push(
        `(equipment_name ILIKE $${idx} ESCAPE '\\' OR asset_number ILIKE $${idx} ESCAPE '\\' OR COALESCE(asset_tag, '') ILIKE $${idx} ESCAPE '\\' OR COALESCE(brand, '') ILIKE $${idx} ESCAPE '\\' OR COALESCE(model, '') ILIKE $${idx} ESCAPE '\\' OR COALESCE(serial_number, '') ILIKE $${idx} ESCAPE '\\')`,
      );
      params.push(escaped);
      idx++;
    }
    if (filter.departmentId) {
      conditions.push(`department_id = $${idx++}`);
      params.push(filter.departmentId);
    }
    if (filter.categoryId) {
      conditions.push(`(category_id = $${idx} OR parent_category_id = $${idx})`);
      params.push(filter.categoryId);
      idx++;
    }
    if (filter.locationId) {
      conditions.push(`location_id = $${idx++}`);
      params.push(filter.locationId);
    }
    if (filter.condition) {
      conditions.push(`condition = $${idx++}`);
      params.push(filter.condition);
    }
    if (filter.status) {
      conditions.push(`status = $${idx++}`);
      params.push(filter.status);
    }
    if (filter.ownership) {
      conditions.push(`ownership = $${idx++}`);
      params.push(filter.ownership);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (filter.page - 1) * filter.limit;

    const countRows = await query<{ total: string }>(
      `SELECT COUNT(*)::TEXT AS total FROM v_equipment_master ${whereClause}`,
      params,
    );

    const rows = await query(
      `SELECT * FROM v_equipment_master ${whereClause}
       ORDER BY asset_number ASC
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, filter.limit, offset],
    );

    return {
      items: rows,
      total: Number(countRows[0]?.total ?? 0),
      page: filter.page,
      limit: filter.limit,
    };
  },

  async listAllForExport() {
    return query(`SELECT * FROM v_equipment_master ORDER BY asset_number ASC`);
  },

  async findById(equipmentId: string) {
    const rows = await query(
      `SELECT * FROM v_equipment_master WHERE equipment_id = $1 LIMIT 1`,
      [equipmentId],
    );
    return rows[0] ?? null;
  },

  async getTimeline(equipmentId: string) {
    const [auditLogs, movements, assignments, maintenance, incidents] = await Promise.all([
      query(
        `SELECT a.*, u.full_name AS actor_name
         FROM equipment_audit_log a
         LEFT JOIN users u ON u.user_id = a.actor_user_id
         WHERE a.equipment_id = $1
         ORDER BY a.changed_at DESC
         LIMIT 50`,
        [equipmentId],
      ),
      query(
        `SELECT m.*, fl.name AS from_location_name, tl.name AS to_location_name,
                pm.name AS moved_by_name, pa.name AS authorized_by_name
         FROM equipment_movements m
         LEFT JOIN locations fl ON fl.location_id = m.from_location_id
         LEFT JOIN locations tl ON tl.location_id = m.to_location_id
         JOIN people pm ON pm.person_id = m.moved_by_person_id
         LEFT JOIN people pa ON pa.person_id = m.authorized_by_person_id
         WHERE m.equipment_id = $1
         ORDER BY m.checkout_date DESC, m.created_at DESC`,
        [equipmentId],
      ),
      query(
        `SELECT a.*, d.name AS department_name, p.name AS custodian_name
         FROM equipment_assignments a
         JOIN departments d ON d.department_id = a.department_id
         LEFT JOIN people p ON p.person_id = a.custodian_person_id
         WHERE a.equipment_id = $1
         ORDER BY a.assigned_date DESC, a.created_at DESC`,
        [equipmentId],
      ),
      query(
        `SELECT m.*, p.name AS reported_by_name
         FROM maintenance_records m
         LEFT JOIN people p ON p.person_id = m.reported_by_person_id
         WHERE m.equipment_id = $1
         ORDER BY m.reported_date DESC, m.created_at DESC`,
        [equipmentId],
      ),
      query(
        `SELECT i.*, l.name AS location_name, pr.name AS reported_by_name, pres.name AS responsible_person_name
         FROM incident_reports i
         LEFT JOIN locations l ON l.location_id = i.location_id
         LEFT JOIN people pr ON pr.person_id = i.reported_by_person_id
         LEFT JOIN people pres ON pres.person_id = i.responsible_person_id
         WHERE i.equipment_id = $1
         ORDER BY i.incident_date DESC, i.created_at DESC`,
        [equipmentId],
      ),
    ]);

    return { auditLogs, movements, assignments, maintenance, incidents };
  },

  async create(input: CreateEquipmentInput, actorUserId: string, clientIp: string | null) {
    return withActorTransaction(actorUserId, clientIp, async (client) => {
      const assetNumRes = input.assetNumber
        ? { rows: [{ asset_number: input.assetNumber }] }
        : await client.query<{ asset_number: string }>(`SELECT fn_next_asset_number() AS asset_number`);
      const assetNumber = assetNumRes.rows[0].asset_number;

      const inserted = await client.query<{ equipment_id: string }>(
        `INSERT INTO equipment (
          asset_number, asset_tag, serial_number, equipment_name, category_id,
          brand, model, specifications, tracking_method, quantity, condition, status,
          ownership, owner_person_id, department_id, custodian_person_id, location_id,
          acquisition_source, supplier_or_donor, invoice_reference, funding_source,
          purchase_price_tzs, purchase_date, warranty_expiry_date, notes
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9, $10, $11, $12,
          $13, $14, $15, $16, $17,
          $18, $19, $20, $21,
          $22, $23, $24, $25
        )
        RETURNING equipment_id`,
        [
          assetNumber,
          input.assetTag ?? null,
          input.serialNumber ?? null,
          input.equipmentName,
          input.categoryId,
          input.brand ?? null,
          input.model ?? null,
          input.specifications ?? null,
          input.trackingMethod,
          input.quantity,
          input.condition,
          input.status ?? 'IN_USE',
          input.ownership,
          input.ownerPersonId ?? null,
          input.departmentId ?? null,
          input.custodianPersonId ?? null,
          input.locationId ?? null,
          input.acquisitionSource,
          input.supplierOrDonor ?? null,
          input.invoiceReference ?? null,
          input.fundingSource ?? null,
          input.purchasePriceTzs ?? null,
          input.purchaseDate ?? null,
          input.warrantyExpiryDate ?? null,
          input.notes ?? null,
        ],
      );

      const equipmentId = inserted.rows[0].equipment_id;

      if (input.departmentId) {
        await client.query(
          `INSERT INTO equipment_assignments (
            equipment_id, department_id, custodian_person_id, assigned_by_user_id,
            condition_on_assign, notes
          ) VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            equipmentId,
            input.departmentId,
            input.custodianPersonId ?? null,
            actorUserId,
            input.condition,
            'Initial intake assignment',
          ],
        );
      }

      await client.query(
        `INSERT INTO equipment_audit_log (equipment_id, changed_field, old_value, new_value, actor_user_id, ip_address)
         VALUES ($1, 'created', NULL, $2, $3, $4)`,
        [equipmentId, assetNumber, actorUserId, clientIp],
      );

      const master = await client.query(`SELECT * FROM v_equipment_master WHERE equipment_id = $1`, [
        equipmentId,
      ]);
      return master.rows[0];
    });
  },

  async update(
    equipmentId: string,
    patch: Partial<CreateEquipmentInput>,
    actorUserId: string,
    clientIp: string | null,
  ) {
    const columnMap: Record<string, string> = {
      assetTag: 'asset_tag',
      serialNumber: 'serial_number',
      equipmentName: 'equipment_name',
      categoryId: 'category_id',
      brand: 'brand',
      model: 'model',
      specifications: 'specifications',
      trackingMethod: 'tracking_method',
      quantity: 'quantity',
      condition: 'condition',
      status: 'status',
      ownership: 'ownership',
      ownerPersonId: 'owner_person_id',
      departmentId: 'department_id',
      custodianPersonId: 'custodian_person_id',
      locationId: 'location_id',
      acquisitionSource: 'acquisition_source',
      supplierOrDonor: 'supplier_or_donor',
      invoiceReference: 'invoice_reference',
      fundingSource: 'funding_source',
      purchasePriceTzs: 'purchase_price_tzs',
      purchaseDate: 'purchase_date',
      warrantyExpiryDate: 'warranty_expiry_date',
      notes: 'notes',
    };

    const sets: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    for (const [key, col] of Object.entries(columnMap)) {
      const val = (patch as Record<string, unknown>)[key];
      if (val !== undefined) {
        sets.push(`${col} = $${idx++}`);
        values.push(val);
      }
    }

    if (sets.length === 0) {
      return this.findById(equipmentId);
    }

    return withActorTransaction(actorUserId, clientIp, async (client) => {
      values.push(equipmentId);
      const res = await client.query(
        `UPDATE equipment SET ${sets.join(', ')} WHERE equipment_id = $${idx} RETURNING equipment_id`,
        values,
      );
      if (res.rowCount === 0) return null;
      const master = await client.query(`SELECT * FROM v_equipment_master WHERE equipment_id = $1`, [
        equipmentId,
      ]);
      return master.rows[0];
    });
  },

  async bulkUpdate(
    equipmentIds: string[],
    patch: { locationId?: string | null; departmentId?: string | null; status?: EquipmentStatus; condition?: Condition },
    actorUserId: string,
    clientIp: string | null,
  ) {
    const sets: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (patch.locationId !== undefined) {
      sets.push(`location_id = $${idx++}`);
      values.push(patch.locationId);
    }
    if (patch.departmentId !== undefined) {
      sets.push(`department_id = $${idx++}`);
      values.push(patch.departmentId);
    }
    if (patch.status !== undefined) {
      sets.push(`status = $${idx++}`);
      values.push(patch.status);
    }
    if (patch.condition !== undefined) {
      sets.push(`condition = $${idx++}`);
      values.push(patch.condition);
    }

    if (sets.length === 0) return 0;

    return withActorTransaction(actorUserId, clientIp, async (client) => {
      values.push(equipmentIds);
      const res = await client.query(
        `UPDATE equipment SET ${sets.join(', ')} WHERE equipment_id = ANY($${idx}::uuid[])`,
        values,
      );
      return res.rowCount ?? 0;
    });
  },

  async retire(
    equipmentId: string,
    targetStatus: 'RETIRED' | 'DISPOSED',
    reason: string,
    actorUserId: string,
    clientIp: string | null,
  ) {
    return withActorTransaction(actorUserId, clientIp, async (client) => {
      const res = await client.query(
        `UPDATE equipment
         SET status = $1, retired_at = NOW(), disposal_reason = $2
         WHERE equipment_id = $3
         RETURNING equipment_id`,
        [targetStatus, reason, equipmentId],
      );
      if (res.rowCount === 0) return null;
      await client.query(
        `UPDATE equipment_assignments SET released_date = CURRENT_DATE WHERE equipment_id = $1 AND released_date IS NULL`,
        [equipmentId],
      );
      const master = await client.query(`SELECT * FROM v_equipment_master WHERE equipment_id = $1`, [
        equipmentId,
      ]);
      return master.rows[0];
    });
  },
};

