-- 04_consumable_stock_view.sql
-- View of consumable stock items with low-stock alert indicators.

CREATE OR REPLACE VIEW v_consumable_stock AS
SELECT
    ci.consumable_id,
    ci.sku,
    ci.item_name,
    ci.category_id,
    c.name AS category_name,
    ci.unit_of_measure,
    ci.current_quantity,
    ci.reorder_level,
    ci.unit_cost_tzs,
    ci.location_id,
    l.name AS location_name,
    ci.department_id,
    d.name AS department_name,
    ci.notes,
    (ci.current_quantity <= ci.reorder_level) AS is_low_stock,
    ci.created_at,
    ci.updated_at
FROM consumable_items ci
LEFT JOIN categories c ON ci.category_id = c.category_id
LEFT JOIN locations l ON ci.location_id = l.location_id
LEFT JOIN departments d ON ci.department_id = d.department_id;

