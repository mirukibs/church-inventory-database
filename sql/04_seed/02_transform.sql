-- 02_transform.sql
-- Performs the ELT transformations to migrate data from staging into the strict production schema.

-- ==========================================
-- 1. DEPARTMENTS
-- ==========================================
INSERT INTO departments (code, name)
VALUES
    ('DEP-001', 'Media'),
    ('DEP-002', 'Sound and Music')
ON CONFLICT (name) DO NOTHING;

-- ==========================================
-- 2. PEOPLE
-- ==========================================
INSERT INTO people (name)
SELECT DISTINCT name_val
FROM (
    SELECT TRIM(owner_person_id) AS name_val
    FROM staging.equipment_raw
    WHERE owner_person_id IS NOT NULL AND TRIM(owner_person_id) <> ''
    UNION
    SELECT TRIM(custodian_person_id) AS name_val
    FROM staging.equipment_raw
    WHERE custodian_person_id IS NOT NULL AND TRIM(custodian_person_id) <> ''
) p
WHERE NOT EXISTS (
    SELECT 1 FROM people existing WHERE LOWER(existing.name) = LOWER(p.name_val)
);

-- ==========================================
-- 3. CATEGORIES
-- ==========================================
INSERT INTO categories (name, parent_category_id)
SELECT DISTINCT TRIM(category), CAST(NULL AS UUID)
FROM staging.equipment_raw
WHERE category IS NOT NULL AND TRIM(category) <> ''
ON CONFLICT DO NOTHING;

INSERT INTO categories (name, parent_category_id)
SELECT DISTINCT TRIM(r.subcategory), c.category_id
FROM staging.equipment_raw r
JOIN categories c ON c.name = TRIM(r.category) AND c.parent_category_id IS NULL
WHERE r.subcategory IS NOT NULL AND TRIM(r.subcategory) <> ''
ON CONFLICT DO NOTHING;

-- ==========================================
-- 4. EQUIPMENT (Core transformation + Quantity Anomaly expansion)
-- ==========================================
INSERT INTO equipment (
    asset_number, asset_tag, equipment_name, category_id, brand, model, serial_number,
    specifications, tracking_method, quantity, condition, status, ownership,
    owner_person_id, department_id, custodian_person_id, location_id,
    acquisition_source, purchase_price_tzs, purchase_date, notes
)
SELECT
    CASE
        WHEN r.tracking_method = 'INDIVIDUAL' AND CAST(r.quantity AS INT) > 1 THEN r.equipment_id || '-' || g.idx
        ELSE r.equipment_id
    END AS asset_number,

    NULLIF(TRIM(r.asset_tag), '') AS asset_tag,

    COALESCE(
        CASE
            WHEN r.tracking_method = 'INDIVIDUAL' AND CAST(r.quantity AS INT) > 1 THEN TRIM(r.equipment_name) || ' [Copy ' || g.idx || ']'
            ELSE NULLIF(TRIM(r.equipment_name), '')
        END,
        'Unknown Equipment'
    ) AS equipment_name,

    COALESCE(
        (
            SELECT sub.category_id
            FROM categories sub
            JOIN categories par ON sub.parent_category_id = par.category_id
            WHERE sub.name = TRIM(r.subcategory) AND par.name = TRIM(r.category)
            LIMIT 1
        ),
        (SELECT category_id FROM categories WHERE name = TRIM(r.subcategory) LIMIT 1),
        (SELECT category_id FROM categories WHERE name = TRIM(r.category) AND parent_category_id IS NULL LIMIT 1)
    ) AS category_id,

    NULLIF(TRIM(r.brand), '') AS brand,
    NULLIF(TRIM(r.model), '') AS model,
    NULLIF(TRIM(r.serial_number), '') AS serial_number,
    NULLIF(TRIM(r.specifications), '') AS specifications,

    COALESCE(CAST(NULLIF(TRIM(r.tracking_method), '') AS tracking_method_enum), 'INDIVIDUAL'::tracking_method_enum),

    COALESCE(
        CASE
            WHEN r.tracking_method = 'INDIVIDUAL' THEN 1
            ELSE CAST(NULLIF(TRIM(r.quantity), '') AS INT)
        END,
        1
    ) AS quantity,

    COALESCE(CAST(NULLIF(TRIM(r.condition), '') AS condition_enum), 'UNKNOWN'::condition_enum),
    CAST(NULLIF(TRIM(r.status), '') AS status_enum),
    COALESCE(CAST(NULLIF(TRIM(r.ownership), '') AS ownership_enum), 'CHURCH'::ownership_enum),

    (SELECT person_id FROM people WHERE name = TRIM(r.owner_person_id) LIMIT 1) AS owner_person_id,

    (SELECT department_id FROM departments WHERE name =
        CASE
            WHEN TRIM(r.department_id) = 'DEP-001' THEN 'Media'
            WHEN TRIM(r.department_id) IN ('DEP-002', 'DEP-003') THEN 'Sound and Music'
        END
    LIMIT 1) AS department_id,

    (SELECT person_id FROM people WHERE name = TRIM(r.custodian_person_id) LIMIT 1) AS custodian_person_id,

    (SELECT location_id FROM locations WHERE name =
        CASE
            WHEN TRIM(r.department_id) = 'DEP-001' THEN 'Media Control Room'
            WHEN TRIM(r.department_id) IN ('DEP-002', 'DEP-003') THEN 'Sound Booth'
            ELSE 'Main Equipment Store'
        END
    LIMIT 1) AS location_id,

    CASE
        WHEN COALESCE(CAST(NULLIF(TRIM(r.ownership), '') AS ownership_enum), 'CHURCH'::ownership_enum) = 'PERSONAL' THEN 'OTHER'::acquisition_source_enum
        ELSE 'PURCHASE'::acquisition_source_enum
    END AS acquisition_source,

    CAST(NULLIF(TRIM(r.unit_cost_tzs), '') AS NUMERIC(14,2)) AS purchase_price_tzs,
    CAST(NULLIF(TRIM(r.purchase_date), '') AS DATE) AS purchase_date,
    NULLIF(TRIM(r.notes), '') AS notes

FROM staging.equipment_raw r
CROSS JOIN generate_series(1,
    CASE
        WHEN r.tracking_method = 'INDIVIDUAL' AND CAST(r.quantity AS INT) > 1 THEN CAST(r.quantity AS INT)
        ELSE 1
    END
) AS g(idx)
ON CONFLICT (asset_number) DO NOTHING;

-- Create initial active custody assignment records for imported items with a department
INSERT INTO equipment_assignments (equipment_id, department_id, custodian_person_id, assigned_date, condition_on_assign, notes)
SELECT
    e.equipment_id,
    e.department_id,
    e.custodian_person_id,
    COALESCE(e.purchase_date, CURRENT_DATE),
    e.condition,
    'Initial assignment from consolidated V1 register'
FROM equipment e
WHERE e.department_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM equipment_assignments ea WHERE ea.equipment_id = e.equipment_id AND ea.released_date IS NULL
  );

-- ==========================================
-- 5. CLEANUP
-- ==========================================
DROP SCHEMA staging CASCADE;
