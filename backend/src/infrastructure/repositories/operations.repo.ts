import { query, withActorTransaction } from '../db.js';
import type { Condition, MovementStatus, MovementType } from '../../domain/types.js';

export const operationsRepo = {
  async getDashboard() {
    const [summaryRows, deptValuation, conditionBreakdown, overdueCheckouts, recentAudit] =
      await Promise.all([
        query(`SELECT * FROM v_dashboard_summary`),
        query(`SELECT * FROM v_department_valuation`),
        query(
          `SELECT condition, COUNT(*)::INT AS count
           FROM equipment
           WHERE status IS DISTINCT FROM 'DISPOSED'
           GROUP BY condition
           ORDER BY count DESC`,
        ),
        query(`SELECT * FROM v_active_checkouts ORDER BY is_overdue DESC, expected_return_date ASC NULLS LAST LIMIT 10`),
        query(
          `SELECT a.audit_id, a.equipment_id, e.asset_number, e.equipment_name,
                  a.changed_field, a.old_value, a.new_value, a.changed_at,
                  u.full_name AS actor_name
           FROM equipment_audit_log a
           JOIN equipment e ON e.equipment_id = a.equipment_id
           LEFT JOIN users u ON u.user_id = a.actor_user_id
           ORDER BY a.changed_at DESC
           LIMIT 15`,
        ),
      ]);

    return {
      summary: summaryRows[0] ?? null,
      departmentValuation: deptValuation,
      conditionBreakdown,
      activeCheckouts: overdueCheckouts,
      recentAudit,
    };
  },

  // MOVEMENTS
  async listMovements(status?: MovementStatus) {
    const params: unknown[] = [];
    const where = status ? `WHERE m.movement_status = $1` : '';
    if (status) params.push(status);

    return query(
      `SELECT m.*, e.asset_number, e.asset_tag, e.equipment_name,
              d.name AS department_name,
              fl.name AS from_location_name, tl.name AS to_location_name,
              pm.name AS moved_by_name, pa.name AS authorized_by_name,
              (m.movement_status = 'CHECKED_OUT' AND m.actual_return_date IS NULL AND m.expected_return_date IS NOT NULL AND m.expected_return_date < CURRENT_DATE) AS is_overdue
       FROM equipment_movements m
       JOIN equipment e ON e.equipment_id = m.equipment_id
       LEFT JOIN departments d ON d.department_id = e.department_id
       LEFT JOIN locations fl ON fl.location_id = m.from_location_id
       LEFT JOIN locations tl ON tl.location_id = m.to_location_id
       JOIN people pm ON pm.person_id = m.moved_by_person_id
       LEFT JOIN people pa ON pa.person_id = m.authorized_by_person_id
       ${where}
       ORDER BY m.checkout_date DESC, m.created_at DESC`,
      params,
    );
  },

  async listActiveCheckouts() {
    return query(`SELECT * FROM v_active_checkouts ORDER BY is_overdue DESC, checkout_date DESC`);
  },

  async createMovement(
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
    return withActorTransaction(actorUserId, clientIp, async (client) => {
      const res = await client.query<{ movement_id: string }>(
        `SELECT fn_checkout_equipment($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) AS movement_id`,
        [
          input.equipmentId,
          input.movementType,
          input.fromLocationId ?? null,
          input.toLocationId ?? null,
          input.destinationName ?? null,
          input.movedByPersonId,
          input.authorizedByPersonId ?? null,
          actorUserId,
          input.purpose ?? null,
          input.checkoutDate ?? null,
          input.expectedReturnDate ?? null,
          input.notes ?? null,
        ],
      );
      const movId = res.rows[0].movement_id;
      const rows = await client.query(`SELECT * FROM equipment_movements WHERE movement_id = $1`, [
        movId,
      ]);
      return rows.rows[0];
    });
  },

  async approveBorrowRequest(
    movementId: string,
    authorizedByPersonId: string | null,
    actorUserId: string,
    clientIp: string | null,
  ) {
    return withActorTransaction(actorUserId, clientIp, async (client) => {
      const res = await client.query(
        `UPDATE equipment_movements
         SET movement_status = 'APPROVED',
             authorized_by_person_id = COALESCE($2, authorized_by_person_id)
         WHERE movement_id = $1 AND movement_status = 'REQUESTED'
         RETURNING *`,
        [movementId, authorizedByPersonId],
      );
      return res.rows[0] ?? null;
    });
  },

  async issueApprovedRequest(movementId: string, actorUserId: string, clientIp: string | null) {
    return withActorTransaction(actorUserId, clientIp, async (client) => {
      const mov = await client.query<{ equipment_id: string }>(
        `UPDATE equipment_movements
         SET movement_status = 'CHECKED_OUT'
         WHERE movement_id = $1 AND movement_status IN ('APPROVED', 'REQUESTED')
         RETURNING equipment_id`,
        [movementId],
      );
      if (mov.rowCount === 0) return null;
      await client.query(`UPDATE equipment SET status = 'CHECKED_OUT' WHERE equipment_id = $1`, [
        mov.rows[0].equipment_id,
      ]);
      const rows = await client.query(`SELECT * FROM equipment_movements WHERE movement_id = $1`, [
        movementId,
      ]);
      return rows.rows[0];
    });
  },

  async cancelMovement(movementId: string, actorUserId: string, clientIp: string | null) {
    return withActorTransaction(actorUserId, clientIp, async (client) => {
      const res = await client.query(
        `UPDATE equipment_movements
         SET movement_status = 'CANCELLED'
         WHERE movement_id = $1 AND movement_status IN ('REQUESTED', 'APPROVED')
         RETURNING *`,
        [movementId],
      );
      return res.rows[0] ?? null;
    });
  },

  async returnMovement(
    movementId: string,
    input: { conditionIn?: Condition; returnLocationId?: string | null; notes?: string | null },
    actorUserId: string,
    clientIp: string | null,
  ) {
    return withActorTransaction(actorUserId, clientIp, async (client) => {
      await client.query(`SELECT fn_return_equipment($1, $2, $3, $4, $5)`, [
        movementId,
        input.conditionIn ?? null,
        input.returnLocationId ?? null,
        input.notes ?? null,
        actorUserId,
      ]);
      const rows = await client.query(`SELECT * FROM equipment_movements WHERE movement_id = $1`, [
        movementId,
      ]);
      return rows.rows[0];
    });
  },

  // ASSIGNMENTS
  async listAssignments(activeOnly = false) {
    const where = activeOnly ? `WHERE a.released_date IS NULL` : '';
    return query(
      `SELECT a.*, e.asset_number, e.equipment_name, e.condition AS current_condition,
              d.name AS department_name, p.name AS custodian_name
       FROM equipment_assignments a
       JOIN equipment e ON e.equipment_id = a.equipment_id
       JOIN departments d ON d.department_id = a.department_id
       LEFT JOIN people p ON p.person_id = a.custodian_person_id
       ${where}
       ORDER BY (a.released_date IS NULL) DESC, a.assigned_date DESC, a.created_at DESC`,
    );
  },

  async assignEquipment(
    input: {
      equipmentId: string;
      departmentId: string;
      custodianPersonId?: string | null;
      notes?: string | null;
    },
    actorUserId: string,
    clientIp: string | null,
  ) {
    return withActorTransaction(actorUserId, clientIp, async (client) => {
      const res = await client.query<{ assignment_id: string }>(
        `SELECT fn_assign_equipment($1, $2, $3, $4, $5) AS assignment_id`,
        [
          input.equipmentId,
          input.departmentId,
          input.custodianPersonId ?? null,
          input.notes ?? null,
          actorUserId,
        ],
      );
      const rows = await client.query(`SELECT * FROM equipment_assignments WHERE assignment_id = $1`, [
        res.rows[0].assignment_id,
      ]);
      return rows.rows[0];
    });
  },

  async releaseAssignment(
    assignmentId: string,
    conditionOnRelease: Condition | null,
    notes: string | null,
    actorUserId: string,
    clientIp: string | null,
  ) {
    return withActorTransaction(actorUserId, clientIp, async (client) => {
      const res = await client.query<{ equipment_id: string }>(
        `UPDATE equipment_assignments
         SET released_date = GREATEST(CURRENT_DATE, assigned_date),
             condition_on_release = COALESCE($2, condition_on_release),
             notes = COALESCE(NULLIF($3, ''), notes)
         WHERE assignment_id = $1 AND released_date IS NULL
         RETURNING equipment_id`,
        [assignmentId, conditionOnRelease, notes],
      );
      if (res.rowCount === 0) return null;

      await client.query(
        `UPDATE equipment
         SET custodian_person_id = NULL,
             condition = COALESCE($2, condition),
             status = CASE WHEN status = 'IN_USE' THEN 'IN_STORAGE'::status_enum ELSE status END
         WHERE equipment_id = $1`,
        [res.rows[0].equipment_id, conditionOnRelease],
      );

      const rows = await client.query(`SELECT * FROM equipment_assignments WHERE assignment_id = $1`, [
        assignmentId,
      ]);
      return rows.rows[0];
    });
  },

  // MAINTENANCE
  async listMaintenance(status?: string) {
    const params: unknown[] = [];
    const where = status ? `WHERE m.status = $1` : '';
    if (status) params.push(status);

    return query(
      `SELECT m.*, e.asset_number, e.equipment_name, d.name AS department_name,
              p.name AS reported_by_name
       FROM maintenance_records m
       JOIN equipment e ON e.equipment_id = m.equipment_id
       LEFT JOIN departments d ON d.department_id = e.department_id
       LEFT JOIN people p ON p.person_id = m.reported_by_person_id
       ${where}
       ORDER BY (m.status IN ('IN_PROGRESS', 'SCHEDULED')) DESC, m.reported_date DESC, m.created_at DESC`,
      params,
    );
  },

  async createMaintenance(
    input: {
      equipmentId: string;
      maintenanceType: string;
      status: string;
      reportedDate?: string | null;
      scheduledDate?: string | null;
      problemDescription: string;
      diagnosis?: string | null;
      serviceProvider?: string | null;
      costTzs?: number;
      reportedByPersonId?: string | null;
    },
    actorUserId: string,
    clientIp: string | null,
  ) {
    return withActorTransaction(actorUserId, clientIp, async (client) => {
      const eq = await client.query<{ condition: Condition }>(
        `SELECT condition FROM equipment WHERE equipment_id = $1 FOR UPDATE`,
        [input.equipmentId],
      );
      if (eq.rowCount === 0) return null;

      const inserted = await client.query(
        `INSERT INTO maintenance_records (
          equipment_id, maintenance_type, status, reported_date, scheduled_date,
          problem_description, diagnosis, service_provider, cost_tzs,
          condition_before, reported_by_person_id, recorded_by_user_id
        ) VALUES ($1, $2, $3, COALESCE($4::DATE, CURRENT_DATE), $5::DATE, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *`,
        [
          input.equipmentId,
          input.maintenanceType,
          input.status,
          input.reportedDate ?? null,
          input.scheduledDate ?? null,
          input.problemDescription,
          input.diagnosis ?? null,
          input.serviceProvider ?? null,
          input.costTzs ?? 0,
          eq.rows[0].condition,
          input.reportedByPersonId ?? null,
          actorUserId,
        ],
      );

      if (input.status === 'IN_PROGRESS') {
        await client.query(`UPDATE equipment SET status = 'UNDER_MAINTENANCE' WHERE equipment_id = $1`, [
          input.equipmentId,
        ]);
      }

      return inserted.rows[0];
    });
  },

  async completeMaintenance(
    maintenanceId: string,
    input: {
      diagnosis?: string | null;
      workPerformed: string;
      serviceProvider?: string | null;
      costTzs: number;
      conditionAfter: Condition;
      completedDate?: string | null;
    },
    actorUserId: string,
    clientIp: string | null,
  ) {
    return withActorTransaction(actorUserId, clientIp, async (client) => {
      const updated = await client.query<{ equipment_id: string }>(
        `UPDATE maintenance_records
         SET status = 'COMPLETED',
             diagnosis = COALESCE($2, diagnosis),
             work_performed = $3,
             service_provider = COALESCE($4, service_provider),
             cost_tzs = $5,
             condition_after = $6,
             completed_date = GREATEST(COALESCE($7::DATE, CURRENT_DATE), reported_date)
         WHERE maintenance_id = $1 AND status <> 'COMPLETED'
         RETURNING equipment_id`,
        [
          maintenanceId,
          input.diagnosis ?? null,
          input.workPerformed,
          input.serviceProvider ?? null,
          input.costTzs,
          input.conditionAfter,
          input.completedDate ?? null,
        ],
      );
      if (updated.rowCount === 0) return null;

      await client.query(
        `UPDATE equipment
         SET condition = $2,
             status = CASE WHEN status = 'UNDER_MAINTENANCE' THEN 'IN_USE'::status_enum ELSE status END
         WHERE equipment_id = $1`,
        [updated.rows[0].equipment_id, input.conditionAfter],
      );

      const rows = await client.query(`SELECT * FROM maintenance_records WHERE maintenance_id = $1`, [
        maintenanceId,
      ]);
      return rows.rows[0];
    });
  },

  // INCIDENTS
  async listIncidents(status?: string) {
    const params: unknown[] = [];
    const where = status ? `WHERE i.status = $1` : '';
    if (status) params.push(status);

    return query(
      `SELECT i.*, e.asset_number, e.equipment_name, l.name AS location_name,
              pr.name AS reported_by_name, pres.name AS responsible_person_name
       FROM incident_reports i
       JOIN equipment e ON e.equipment_id = i.equipment_id
       LEFT JOIN locations l ON l.location_id = i.location_id
       LEFT JOIN people pr ON pr.person_id = i.reported_by_person_id
       LEFT JOIN people pres ON pres.person_id = i.responsible_person_id
       ${where}
       ORDER BY (i.status IN ('REPORTED', 'INVESTIGATING')) DESC, i.incident_date DESC, i.created_at DESC`,
      params,
    );
  },

  async createIncident(
    input: {
      equipmentId: string;
      incidentType: string;
      incidentDate?: string | null;
      locationId?: string | null;
      reportedByPersonId?: string | null;
      responsiblePersonId?: string | null;
      description: string;
      estimatedLossTzs?: number | null;
    },
    actorUserId: string,
    clientIp: string | null,
  ) {
    return withActorTransaction(actorUserId, clientIp, async (client) => {
      const inserted = await client.query(
        `INSERT INTO incident_reports (
          equipment_id, incident_type, status, incident_date, location_id,
          reported_by_person_id, responsible_person_id, recorded_by_user_id,
          description, estimated_loss_tzs
        ) VALUES ($1, $2, 'REPORTED', COALESCE($3::DATE, CURRENT_DATE), $4, $5, $6, $7, $8, $9)
        RETURNING *`,
        [
          input.equipmentId,
          input.incidentType,
          input.incidentDate ?? null,
          input.locationId ?? null,
          input.reportedByPersonId ?? null,
          input.responsiblePersonId ?? null,
          actorUserId,
          input.description,
          input.estimatedLossTzs ?? null,
        ],
      );

      if (input.incidentType === 'LOSS' || input.incidentType === 'THEFT') {
        await client.query(`UPDATE equipment SET status = 'LOST' WHERE equipment_id = $1`, [
          input.equipmentId,
        ]);
      } else if (input.incidentType === 'DAMAGE') {
        await client.query(`UPDATE equipment SET condition = 'NEEDS_REPAIR' WHERE equipment_id = $1 AND condition = 'GOOD'`, [
          input.equipmentId,
        ]);
      }

      return inserted.rows[0];
    });
  },

  async updateIncident(
    incidentId: string,
    patch: { status?: string; resolutionNotes?: string | null; resolvedDate?: string | null; estimatedLossTzs?: number | null },
    actorUserId: string,
    clientIp: string | null,
  ) {
    return withActorTransaction(actorUserId, clientIp, async (client) => {
      const res = await client.query(
        `UPDATE incident_reports
         SET status = COALESCE($2, status),
             resolution_notes = COALESCE($3, resolution_notes),
             resolved_date = CASE
               WHEN $2 IN ('RESOLVED', 'CLOSED') THEN GREATEST(COALESCE($4::DATE, CURRENT_DATE), incident_date)
               ELSE COALESCE($4::DATE, resolved_date)
             END,
             estimated_loss_tzs = COALESCE($5, estimated_loss_tzs)
         WHERE incident_id = $1
         RETURNING *`,
        [
          incidentId,
          patch.status ?? null,
          patch.resolutionNotes ?? null,
          patch.resolvedDate ?? null,
          patch.estimatedLossTzs ?? null,
        ],
      );
      return res.rows[0] ?? null;
    });
  },

  // CONSUMABLES
  async listConsumables(lowStockOnly = false) {
    const where = lowStockOnly ? `WHERE is_low_stock = TRUE` : '';
    return query(`SELECT * FROM v_consumable_stock ${where} ORDER BY is_low_stock DESC, item_name ASC`);
  },

  async listStockMovements(consumableId: string) {
    return query(
      `SELECT sm.*, d.name AS department_name, p.name AS person_name, u.full_name AS recorded_by_name
       FROM stock_movements sm
       LEFT JOIN departments d ON d.department_id = sm.department_id
       LEFT JOIN people p ON p.person_id = sm.person_id
       LEFT JOIN users u ON u.user_id = sm.recorded_by_user_id
       WHERE sm.consumable_id = $1
       ORDER BY sm.movement_date DESC`,
      [consumableId],
    );
  },

  async createConsumable(
    input: {
      sku: string;
      itemName: string;
      categoryId?: string | null;
      unitOfMeasure: string;
      initialQuantity: number;
      reorderLevel: number;
      unitCostTzs?: number | null;
      locationId?: string | null;
      departmentId?: string | null;
      notes?: string | null;
    },
    actorUserId: string,
    clientIp: string | null,
  ) {
    return withActorTransaction(actorUserId, clientIp, async (client) => {
      const inserted = await client.query<{ consumable_id: string }>(
        `INSERT INTO consumable_items (
          sku, item_name, category_id, unit_of_measure, current_quantity,
          reorder_level, unit_cost_tzs, location_id, department_id, notes
        ) VALUES ($1, $2, $3, $4, 0, $5, $6, $7, $8, $9)
        RETURNING consumable_id`,
        [
          input.sku,
          input.itemName,
          input.categoryId ?? null,
          input.unitOfMeasure,
          input.reorderLevel,
          input.unitCostTzs ?? null,
          input.locationId ?? null,
          input.departmentId ?? null,
          input.notes ?? null,
        ],
      );
      const consumableId = inserted.rows[0].consumable_id;

      if (input.initialQuantity > 0) {
        await client.query(`SELECT fn_record_stock_movement($1, 'RECEIPT', $2, $3, NULL, $4, $5)`, [
          consumableId,
          input.initialQuantity,
          input.departmentId ?? null,
          actorUserId,
          'Initial stock entry',
        ]);
      }

      const view = await client.query(`SELECT * FROM v_consumable_stock WHERE consumable_id = $1`, [
        consumableId,
      ]);
      return view.rows[0];
    });
  },

  async recordStockMovement(
    consumableId: string,
    input: {
      movementType: string;
      quantity: number;
      departmentId?: string | null;
      personId?: string | null;
      referenceNote?: string | null;
    },
    actorUserId: string,
    clientIp: string | null,
  ) {
    return withActorTransaction(actorUserId, clientIp, async (client) => {
      await client.query(`SELECT fn_record_stock_movement($1, $2, $3, $4, $5, $6, $7)`, [
        consumableId,
        input.movementType,
        input.quantity,
        input.departmentId ?? null,
        input.personId ?? null,
        actorUserId,
        input.referenceNote ?? null,
      ]);
      const view = await client.query(`SELECT * FROM v_consumable_stock WHERE consumable_id = $1`, [
        consumableId,
      ]);
      return view.rows[0];
    });
  },

  // AUDIT LOGS
  async listAuditLogs(limit = 100, equipmentId?: string) {
    const params: unknown[] = [];
    const where = equipmentId ? `WHERE a.equipment_id = $1` : '';
    if (equipmentId) params.push(equipmentId);
    params.push(limit);

    return query(
      `SELECT a.*, e.asset_number, e.equipment_name, u.full_name AS actor_name, u.email AS actor_email
       FROM equipment_audit_log a
       JOIN equipment e ON e.equipment_id = a.equipment_id
       LEFT JOIN users u ON u.user_id = a.actor_user_id
       ${where}
       ORDER BY a.changed_at DESC
       LIMIT $${params.length}`,
      params,
    );
  },
};

