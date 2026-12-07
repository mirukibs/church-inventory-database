-- 00_reference_seed.sql
-- Idempotent core organizational structure, locations, users, and baseline consumables.

-- 1. Departments
INSERT INTO departments (code, name, description) VALUES
    ('DEP-001', 'Media', 'Media, streaming, photography, videography, and ICT infrastructure'),
    ('DEP-002', 'Sound and Music', 'Audio systems, microphones, mixers, choir, and musical instruments'),
    ('DEP-004', 'Ushers', 'General premises custody, main hall furniture, and equipment register keeping'),
    ('DEP-005', 'Pastor''s Office', 'Administrative and elder council oversight')
ON CONFLICT (name) DO UPDATE SET
    code = COALESCE(departments.code, EXCLUDED.code),
    description = COALESCE(departments.description, EXCLUDED.description);

-- 2. Locations Hierarchy
INSERT INTO locations (name, location_type, parent_location_id, description)
VALUES ('Main Church Campus', 'CAMPUS', NULL, 'Primary church grounds and facilities')
ON CONFLICT DO NOTHING;

WITH campus AS (
    SELECT location_id FROM locations WHERE name = 'Main Church Campus' AND parent_location_id IS NULL LIMIT 1
)
INSERT INTO locations (name, location_type, parent_location_id, description)
SELECT v.name, v.ltype::location_type_enum, campus.location_id, v.descr
FROM campus
CROSS JOIN (
    VALUES
        ('Main Sanctuary', 'ROOM', 'Main congregation worship hall'),
        ('Media Control Room', 'ROOM', 'Livestreaming, cameras, and ICT operations'),
        ('Sound Booth', 'ROOM', 'Audio mixing console and PA rack'),
        ('Media Storage Room', 'STORAGE', 'Locked storage for cameras, tripods, and spare cables'),
        ('Ushers Office', 'ROOM', 'General equipment custody and dispatch desk'),
        ('Choir Room', 'ROOM', 'Musicians and choir rehearsal room'),
        ('Pastor''s Office', 'ROOM', 'Pastoral and administrative offices'),
        ('Main Equipment Store', 'STORAGE', 'Central institutional equipment storeroom')
) AS v(name, ltype, descr)
ON CONFLICT DO NOTHING;

-- 3. Default Application Users (bcrypt via pgcrypto)
INSERT INTO users (email, password_hash, full_name, role, department_id)
VALUES
    ('admin@church.org', crypt('Admin@123456', gen_salt('bf', 10)), 'System Administrator', 'ADMIN', NULL),
    ('manager@church.org', crypt('Manager@123456', gen_salt('bf', 10)), 'Inventory Manager', 'INVENTORY_MANAGER', (SELECT department_id FROM departments WHERE name = 'Ushers' LIMIT 1)),
    ('usher@church.org', crypt('Usher@123456', gen_salt('bf', 10)), 'Head Usher Storekeeper', 'STOREKEEPER', (SELECT department_id FROM departments WHERE name = 'Ushers' LIMIT 1)),
    ('pastor@church.org', crypt('Pastor@123456', gen_salt('bf', 10)), 'Elder Oversight Auditor', 'AUDITOR', (SELECT department_id FROM departments WHERE name = 'Pastor''s Office' LIMIT 1))
ON CONFLICT (email) DO NOTHING;

-- 4. Baseline Consumable Categories & Sample Stock Items
INSERT INTO categories (name, parent_category_id)
VALUES ('Consumables & Supplies', NULL)
ON CONFLICT DO NOTHING;

WITH cat AS (
    SELECT category_id FROM categories WHERE name = 'Consumables & Supplies' AND parent_category_id IS NULL LIMIT 1
),
store AS (
    SELECT location_id FROM locations WHERE name = 'Main Equipment Store' LIMIT 1
),
ushers AS (
    SELECT department_id FROM departments WHERE name = 'Ushers' LIMIT 1
)
INSERT INTO consumable_items (sku, item_name, category_id, unit_of_measure, current_quantity, reorder_level, unit_cost_tzs, location_id, department_id, notes)
SELECT s.sku, s.item_name, cat.category_id, s.uom, s.qty, s.reorder, s.cost, store.location_id, ushers.department_id, s.notes
FROM cat, store, ushers
CROSS JOIN (
    VALUES
        ('CON-0001', 'AA Alkaline Batteries (Pack of 4)', 'packs', 24, 8, 6000.00, 'For wireless handheld and lapel microphones'),
        ('CON-0002', '9V Rechargeable Batteries', 'pcs', 12, 4, 15000.00, 'Sound & music wireless pack spares'),
        ('CON-0003', 'XLR Male-Female Connectors', 'pcs', 10, 5, 8500.00, 'Spare solderable audio connectors'),
        ('CON-0004', 'Gaffer Tape 50mm (Black)', 'rolls', 3, 4, 18000.00, 'Stage cable securing tape'),
        ('CON-0005', 'Canon Printer Ink Cartridges', 'pcs', 4, 2, 45000.00, 'Ushers & Pastor office printer stock')
) AS s(sku, item_name, uom, qty, reorder, cost, notes)
ON CONFLICT (sku) DO NOTHING;

-- Record initial stock receipts only for newly created consumables without movements
INSERT INTO stock_movements (consumable_id, movement_type, quantity_delta, resulting_quantity, department_id, recorded_by_user_id, reference_note)
SELECT
    ci.consumable_id,
    'RECEIPT'::stock_movement_type_enum,
    ci.current_quantity,
    ci.current_quantity,
    ci.department_id,
    (SELECT user_id FROM users WHERE email = 'admin@church.org' LIMIT 1),
    'Initial baseline inventory stock'
FROM consumable_items ci
WHERE ci.current_quantity > 0
  AND NOT EXISTS (
      SELECT 1 FROM stock_movements sm WHERE sm.consumable_id = ci.consumable_id
  );

