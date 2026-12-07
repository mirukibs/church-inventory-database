-- 03_fallback_sample_seed.sql
-- Minimal sample dataset executed ONLY when Equipment.csv is absent (e.g., CI or fresh clone).

INSERT INTO people (name, phone_number) VALUES
    ('Sample Media Custodian', NULL),
    ('Sample Sound Custodian', NULL)
ON CONFLICT DO NOTHING;

INSERT INTO categories (name, parent_category_id) VALUES
    ('Cameras', NULL),
    ('Audio', NULL)
ON CONFLICT DO NOTHING;

INSERT INTO categories (name, parent_category_id)
SELECT 'Video Camera', category_id FROM categories WHERE name = 'Cameras' AND parent_category_id IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO categories (name, parent_category_id)
SELECT 'Microphone', category_id FROM categories WHERE name = 'Audio' AND parent_category_id IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO equipment (
    asset_number, equipment_name, category_id, brand, model, tracking_method, quantity,
    condition, status, ownership, department_id, location_id, acquisition_source, purchase_price_tzs
)
SELECT
    'EQ-000001',
    'PTZ Main Sanctuary Camera',
    (SELECT category_id FROM categories WHERE name = 'Video Camera' LIMIT 1),
    'PTZOptics',
    '20X-SDI',
    'INDIVIDUAL',
    1,
    'GOOD',
    'IN_USE',
    'CHURCH',
    (SELECT department_id FROM departments WHERE name = 'Media' LIMIT 1),
    (SELECT location_id FROM locations WHERE name = 'Media Control Room' LIMIT 1),
    'PURCHASE',
    3500000.00
WHERE NOT EXISTS (SELECT 1 FROM equipment WHERE asset_number = 'EQ-000001');

INSERT INTO equipment (
    asset_number, equipment_name, category_id, brand, model, tracking_method, quantity,
    condition, status, ownership, department_id, location_id, acquisition_source, purchase_price_tzs
)
SELECT
    'EQ-000002',
    'Wireless Handheld Microphone',
    (SELECT category_id FROM categories WHERE name = 'Microphone' LIMIT 1),
    'Shure',
    'BLX24/SM58',
    'INDIVIDUAL',
    1,
    'GOOD',
    'IN_USE',
    'CHURCH',
    (SELECT department_id FROM departments WHERE name = 'Sound and Music' LIMIT 1),
    (SELECT location_id FROM locations WHERE name = 'Sound Booth' LIMIT 1),
    'PURCHASE',
    1200000.00
WHERE NOT EXISTS (SELECT 1 FROM equipment WHERE asset_number = 'EQ-000002');

