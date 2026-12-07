-- 03_indexes.sql
-- Performance indexes and partial uniqueness constraints

-- Equipment query & filter indexes
CREATE INDEX idx_equipment_category ON equipment(category_id);
CREATE INDEX idx_equipment_department ON equipment(department_id);
CREATE INDEX idx_equipment_location ON equipment(location_id);
CREATE INDEX idx_equipment_custodian ON equipment(custodian_person_id);
CREATE INDEX idx_equipment_owner ON equipment(owner_person_id);
CREATE INDEX idx_equipment_status_condition ON equipment(status, condition);
CREATE INDEX idx_equipment_name_lower ON equipment(LOWER(equipment_name));

-- Enforce at most one active assignment per equipment item
CREATE UNIQUE INDEX ux_active_assignment_per_equipment
    ON equipment_assignments(equipment_id)
    WHERE released_date IS NULL;

CREATE INDEX idx_assignments_equipment ON equipment_assignments(equipment_id, assigned_date DESC);
CREATE INDEX idx_assignments_department ON equipment_assignments(department_id);

-- Active checkouts and movement history
CREATE INDEX idx_active_movements
    ON equipment_movements(equipment_id)
    WHERE actual_return_date IS NULL AND movement_status = 'CHECKED_OUT';

CREATE INDEX idx_movements_equipment ON equipment_movements(equipment_id, checkout_date DESC);
CREATE INDEX idx_movements_status ON equipment_movements(movement_status, expected_return_date);

-- Maintenance & incidents
CREATE INDEX idx_maintenance_equipment ON maintenance_records(equipment_id, reported_date DESC);
CREATE INDEX idx_maintenance_status ON maintenance_records(status, scheduled_date);

CREATE INDEX idx_incidents_equipment ON incident_reports(equipment_id, incident_date DESC);
CREATE INDEX idx_incidents_status ON incident_reports(status);

-- Consumables & stock ledger
CREATE INDEX idx_consumables_location ON consumable_items(location_id);
CREATE INDEX idx_consumables_department ON consumable_items(department_id);
CREATE INDEX idx_stock_movements_consumable ON stock_movements(consumable_id, movement_date DESC);

-- Auth refresh tokens
CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_family ON refresh_tokens(family_id);

