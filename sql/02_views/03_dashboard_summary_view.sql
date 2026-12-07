-- 03_dashboard_summary_view.sql
-- Executive oversight & operational KPI views for management and reporting.

CREATE OR REPLACE VIEW v_dashboard_summary AS
SELECT
    (SELECT COUNT(*)::INT FROM equipment WHERE status IS DISTINCT FROM 'DISPOSED') AS total_assets,
    (SELECT COALESCE(SUM(quantity), 0)::INT FROM equipment WHERE status IS DISTINCT FROM 'DISPOSED') AS total_units,
    (SELECT COALESCE(SUM(COALESCE(purchase_price_tzs, 0) * quantity), 0)::NUMERIC(14,2)
     FROM equipment WHERE status IS DISTINCT FROM 'DISPOSED') AS total_valuation_tzs,
    (SELECT COUNT(*)::INT FROM equipment WHERE status = 'IN_USE') AS in_use_count,
    (SELECT COUNT(*)::INT FROM equipment WHERE status = 'CHECKED_OUT') AS checked_out_count,
    (SELECT COUNT(*)::INT FROM equipment WHERE status = 'UNDER_MAINTENANCE') AS under_maintenance_count,
    (SELECT COUNT(*)::INT FROM equipment WHERE condition IN ('NEEDS_REPAIR', 'BROKEN') AND status IS DISTINCT FROM 'DISPOSED') AS needs_repair_or_broken_count,
    (SELECT COUNT(*)::INT FROM v_active_checkouts) AS active_checkouts_count,
    (SELECT COUNT(*)::INT FROM v_active_checkouts WHERE is_overdue) AS overdue_checkouts_count,
    (SELECT COUNT(*)::INT FROM maintenance_records WHERE status IN ('SCHEDULED', 'IN_PROGRESS')) AS open_maintenance_count,
    (SELECT COUNT(*)::INT FROM incident_reports WHERE status IN ('REPORTED', 'INVESTIGATING')) AS open_incidents_count,
    (SELECT COUNT(*)::INT FROM consumable_items WHERE current_quantity <= reorder_level) AS low_stock_consumables_count,
    (SELECT COALESCE(SUM(cost_tzs), 0)::NUMERIC(14,2) FROM maintenance_records) AS total_maintenance_spend_tzs;

CREATE OR REPLACE VIEW v_department_valuation AS
SELECT
    d.department_id,
    d.name AS department_name,
    COUNT(e.equipment_id)::INT AS asset_count,
    COALESCE(SUM(e.quantity), 0)::INT AS total_units,
    COALESCE(SUM(COALESCE(e.purchase_price_tzs, 0) * e.quantity), 0)::NUMERIC(14,2) AS total_valuation_tzs,
    COUNT(e.equipment_id) FILTER (WHERE e.condition IN ('NEEDS_REPAIR', 'BROKEN'))::INT AS attention_needed_count
FROM departments d
LEFT JOIN equipment e ON e.department_id = d.department_id AND e.status IS DISTINCT FROM 'DISPOSED'
WHERE d.is_active = TRUE
GROUP BY d.department_id, d.name
ORDER BY total_valuation_tzs DESC, d.name ASC;

