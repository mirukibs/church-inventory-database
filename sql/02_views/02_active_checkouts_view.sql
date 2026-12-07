-- 02_active_checkouts_view.sql
-- Active equipment checkouts currently outside storage/normal custody with overdue tracking.

CREATE OR REPLACE VIEW v_active_checkouts AS
SELECT
    m.movement_id,
    m.equipment_id,
    e.asset_number,
    e.asset_tag,
    e.equipment_name,
    d.name AS department_name,
    m.movement_type,
    m.movement_status,
    m.from_location_id,
    fl.name AS from_location_name,
    m.to_location_id,
    tl.name AS to_location_name,
    m.destination_name,
    m.moved_by_person_id,
    p_moved.name AS moved_by,
    m.authorized_by_person_id,
    p_auth.name AS authorized_by,
    m.purpose,
    m.checkout_date,
    m.expected_return_date,
    m.condition_out,
    (m.expected_return_date IS NOT NULL AND m.expected_return_date < CURRENT_DATE) AS is_overdue,
    CASE
        WHEN m.expected_return_date IS NOT NULL AND m.expected_return_date < CURRENT_DATE
        THEN (CURRENT_DATE - m.expected_return_date)
        ELSE 0
    END AS days_overdue
FROM equipment_movements m
JOIN equipment e ON m.equipment_id = e.equipment_id
LEFT JOIN departments d ON e.department_id = d.department_id
LEFT JOIN locations fl ON m.from_location_id = fl.location_id
LEFT JOIN locations tl ON m.to_location_id = tl.location_id
JOIN people p_moved ON m.moved_by_person_id = p_moved.person_id
LEFT JOIN people p_auth ON m.authorized_by_person_id = p_auth.person_id
WHERE m.actual_return_date IS NULL
  AND m.movement_status = 'CHECKED_OUT';
