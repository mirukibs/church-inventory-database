-- 01_equipment_master_view.sql
-- Comprehensive human-readable view of equipment with resolved taxonomy, custody, location, and maintenance metrics.

CREATE OR REPLACE VIEW v_equipment_master AS
SELECT
    e.equipment_id,
    e.asset_number,
    e.asset_tag,
    e.serial_number,
    e.equipment_name,
    e.category_id,
    c.name AS category_name,
    c.parent_category_id,
    pc.name AS parent_category_name,
    e.brand,
    e.model,
    e.specifications,
    e.tracking_method,
    e.quantity,
    e.condition,
    e.status,
    e.ownership,
    e.owner_person_id,
    o.name AS owner_name,
    e.department_id,
    d.name AS department_name,
    e.custodian_person_id,
    cust.name AS custodian_name,
    e.location_id,
    loc.name AS location_name,
    loc.location_type,
    e.acquisition_source,
    e.supplier_or_donor,
    e.invoice_reference,
    e.funding_source,
    e.purchase_price_tzs,
    e.purchase_date,
    e.warranty_expiry_date,
    e.notes,
    e.retired_at,
    e.disposal_reason,
    e.created_at,
    e.updated_at,
    EXISTS (
        SELECT 1
        FROM equipment_movements m
        WHERE m.equipment_id = e.equipment_id
          AND m.actual_return_date IS NULL
          AND m.movement_status = 'CHECKED_OUT'
    ) AS is_checked_out,
    COALESCE(maint.maintenance_count, 0) AS maintenance_count,
    COALESCE(maint.total_maintenance_cost_tzs, 0)::NUMERIC(14,2) AS total_maintenance_cost_tzs
FROM equipment e
LEFT JOIN categories c ON e.category_id = c.category_id
LEFT JOIN categories pc ON c.parent_category_id = pc.category_id
LEFT JOIN people o ON e.owner_person_id = o.person_id
LEFT JOIN departments d ON e.department_id = d.department_id
LEFT JOIN people cust ON e.custodian_person_id = cust.person_id
LEFT JOIN locations loc ON e.location_id = loc.location_id
LEFT JOIN (
    SELECT
        equipment_id,
        COUNT(*)::INT AS maintenance_count,
        SUM(cost_tzs) AS total_maintenance_cost_tzs
    FROM maintenance_records
    GROUP BY equipment_id
) maint ON maint.equipment_id = e.equipment_id;
