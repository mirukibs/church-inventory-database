import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../src/app.js';
import { pool } from '../src/infrastructure/db.js';
import type { FastifyInstance } from 'fastify';

const runIntegration = process.env.RUN_INTEGRATION_TESTS === 'true';

describe.skipIf(!runIntegration)('Full-Stack API & Database Integration', () => {
  let app: FastifyInstance;
  let adminToken = '';
  let refreshCookie = '';
  let createdEquipmentId = '';
  let createdMovementId = '';
  let createdMaintenanceId = '';
  let createdIncidentId = '';
  let createdConsumableId = '';
  let sampleCategoryId = '';
  let sampleDepartmentId = '';
  let sampleLocationId = '';
  let samplePersonId = '';

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    if (createdEquipmentId) {
      await pool.query('DELETE FROM equipment WHERE equipment_id = $1', [createdEquipmentId]);
    }
    if (createdConsumableId) {
      await pool.query('DELETE FROM consumable_items WHERE consumable_id = $1', [createdConsumableId]);
    }
    await app.close();
    await pool.end();
  });

  it('authenticates seeded admin, sets HttpOnly refresh cookie, rotates & detects reuse', async () => {
    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'admin@church.org', password: 'Admin@123456' },
    });
    expect(loginRes.statusCode).toBe(200);
    const body = loginRes.json();
    expect(body.accessToken).toBeTruthy();
    expect(body.user.role).toBe('ADMIN');
    adminToken = body.accessToken;

    const setCookie = loginRes.headers['set-cookie'];
    const cookieStr = Array.isArray(setCookie) ? setCookie[0] : String(setCookie);
    expect(cookieStr).toContain('refresh_token=');
    expect(cookieStr).toContain('HttpOnly');
    refreshCookie = cookieStr.split(';')[0];

    // Rotate refresh token
    const refresh1 = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: { cookie: refreshCookie },
    });
    expect(refresh1.statusCode).toBe(200);
    adminToken = refresh1.json().accessToken;

    // Replay old refresh token -> triggers theft reuse detection (401)
    const replay = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: { cookie: refreshCookie },
    });
    expect(replay.statusCode).toBe(401);
  });

  it('enforces RBAC: blocks AUDITOR from creating equipment', async () => {
    const pastorLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'pastor@church.org', password: 'Pastor@123456' },
    });
    expect(pastorLogin.statusCode).toBe(200);
    const pastorToken = pastorLogin.json().accessToken;

    const cats = await app.inject({
      method: 'GET',
      url: '/api/categories',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    sampleCategoryId = cats.json().items[0].category_id;

    const forbidden = await app.inject({
      method: 'POST',
      url: '/api/equipment',
      headers: { authorization: `Bearer ${pastorToken}` },
      payload: {
        equipmentName: 'Unauthorized Camera',
        categoryId: sampleCategoryId,
        trackingMethod: 'INDIVIDUAL',
        quantity: 1,
        condition: 'GOOD',
        ownership: 'CHURCH',
      },
    });
    expect(forbidden.statusCode).toBe(403);
  });

  it('runs complete asset lifecycle: intake, movement checkout/return, maintenance, incident, and audit trigger verification', async () => {
    const [depts, locs, people] = await Promise.all([
      app.inject({ method: 'GET', url: '/api/departments', headers: { authorization: `Bearer ${adminToken}` } }),
      app.inject({ method: 'GET', url: '/api/locations', headers: { authorization: `Bearer ${adminToken}` } }),
      app.inject({ method: 'GET', url: '/api/people', headers: { authorization: `Bearer ${adminToken}` } }),
    ]);

    sampleDepartmentId = depts.json().items[0].department_id;
    sampleLocationId = locs.json().items.find((l: { location_type: string }) => l.location_type === 'ROOM').location_id;
    samplePersonId = people.json().items[0]?.person_id;

    if (!samplePersonId) {
      const p = await app.inject({
        method: 'POST',
        url: '/api/people',
        headers: { authorization: `Bearer ${adminToken}` },
        payload: { name: 'Integration Tester' },
      });
      samplePersonId = p.json().person.person_id;
    }

    // 1. Create equipment
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/equipment',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        equipmentName: 'Integration Test Shure SM58',
        categoryId: sampleCategoryId,
        brand: 'Shure',
        model: 'SM58',
        trackingMethod: 'INDIVIDUAL',
        quantity: 1,
        condition: 'GOOD',
        status: 'IN_USE',
        ownership: 'CHURCH',
        departmentId: sampleDepartmentId,
        locationId: sampleLocationId,
        acquisitionSource: 'PURCHASE',
        purchasePriceTzs: 250000,
      },
    });
    expect(createRes.statusCode).toBe(201);
    createdEquipmentId = createRes.json().equipment.equipment_id;

    // 2. External Checkout
    const checkoutRes = await app.inject({
      method: 'POST',
      url: '/api/movements',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        equipmentId: createdEquipmentId,
        movementType: 'EXTERNAL_CHECKOUT',
        destinationName: 'Dodoma Youth Camp',
        movedByPersonId: samplePersonId,
        purpose: 'Youth outreach service',
      },
    });
    expect(checkoutRes.statusCode).toBe(201);
    createdMovementId = checkoutRes.json().movement.movement_id;

    // 3. Return Inspection
    const returnRes = await app.inject({
      method: 'POST',
      url: `/api/movements/${createdMovementId}/return`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { conditionIn: 'NEEDS_REPAIR', notes: 'Minor grille dent' },
    });
    expect(returnRes.statusCode).toBe(200);
    expect(returnRes.json().movement.movement_status).toBe('RETURNED');

    // 4. Maintenance create + complete
    const maintRes = await app.inject({
      method: 'POST',
      url: '/api/maintenance',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        equipmentId: createdEquipmentId,
        maintenanceType: 'CORRECTIVE',
        status: 'IN_PROGRESS',
        problemDescription: 'Replace dented microphone grille',
        costTzs: 25000,
      },
    });
    expect(maintRes.statusCode).toBe(201);
    createdMaintenanceId = maintRes.json().maintenance.maintenance_id;

    const completeRes = await app.inject({
      method: 'POST',
      url: `/api/maintenance/${createdMaintenanceId}/complete`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        workPerformed: 'Installed replacement grille',
        costTzs: 25000,
        conditionAfter: 'GOOD',
      },
    });
    expect(completeRes.statusCode).toBe(200);

    // 5. Incident report
    const incRes = await app.inject({
      method: 'POST',
      url: '/api/incidents',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        equipmentId: createdEquipmentId,
        incidentType: 'MALFUNCTION',
        description: 'Intermittent XLR lock',
      },
    });
    expect(incRes.statusCode).toBe(201);
    createdIncidentId = incRes.json().incident.incident_id;
    expect(createdIncidentId).toBeTruthy();

    // 6. Verify automated audit log captured status & condition changes with actor_user_id
    const detailRes = await app.inject({
      method: 'GET',
      url: `/api/equipment/${createdEquipmentId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(detailRes.statusCode).toBe(200);
    const detail = detailRes.json();
    expect(detail.equipment.condition).toBe('GOOD');
    expect(detail.timeline.auditLogs.length).toBeGreaterThanOrEqual(3);
  });

  it('tracks consumable stock ledger and blocks negative stock', async () => {
    const createCon = await app.inject({
      method: 'POST',
      url: '/api/consumables',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        sku: `TEST-${Date.now()}`,
        itemName: 'Integration AA Pack',
        unitOfMeasure: 'packs',
        initialQuantity: 10,
        reorderLevel: 3,
      },
    });
    expect(createCon.statusCode).toBe(201);
    createdConsumableId = createCon.json().consumable.consumable_id;

    const issueOk = await app.inject({
      method: 'POST',
      url: `/api/consumables/${createdConsumableId}/movements`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { movementType: 'ISSUE', quantity: 4, referenceNote: 'Sunday service' },
    });
    expect(issueOk.statusCode).toBe(201);
    expect(issueOk.json().consumable.current_quantity).toBe(6);

    const overIssue = await app.inject({
      method: 'POST',
      url: `/api/consumables/${createdConsumableId}/movements`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { movementType: 'ISSUE', quantity: 99, referenceNote: 'Should fail' },
    });
    expect(overIssue.statusCode).toBe(400);
  });
});

