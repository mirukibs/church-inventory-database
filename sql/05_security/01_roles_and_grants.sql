-- 01_roles_and_grants.sql
-- Least-privilege database roles and append-only protections on audit & stock ledger tables.

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inventory_reader') THEN
        CREATE ROLE inventory_reader NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inventory_operator') THEN
        CREATE ROLE inventory_operator NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inventory_manager') THEN
        CREATE ROLE inventory_manager NOLOGIN;
    END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO inventory_reader, inventory_operator, inventory_manager;

-- Read-only privileges
GRANT SELECT ON ALL TABLES IN SCHEMA public TO inventory_reader;

-- Operator privileges (movements, assignments, maintenance, incidents, stock ledger)
GRANT SELECT ON ALL TABLES IN SCHEMA public TO inventory_operator;
GRANT INSERT, UPDATE ON equipment, equipment_assignments, equipment_movements, maintenance_records, incident_reports, consumable_items TO inventory_operator;
GRANT INSERT ON stock_movements, equipment_audit_log TO inventory_operator;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO inventory_operator;

-- Manager privileges (full operational CRUD, still append-only on audit_log & stock_movements)
GRANT SELECT ON ALL TABLES IN SCHEMA public TO inventory_manager;
GRANT INSERT, UPDATE, DELETE ON people, departments, locations, categories, equipment, equipment_assignments, equipment_movements, maintenance_records, incident_reports, consumable_items TO inventory_manager;
GRANT INSERT ON stock_movements, equipment_audit_log TO inventory_manager;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO inventory_manager;

-- Explicitly revoke UPDATE/DELETE on append-only audit & ledger tables
REVOKE UPDATE, DELETE ON equipment_audit_log FROM inventory_reader, inventory_operator, inventory_manager;
REVOKE UPDATE, DELETE ON stock_movements FROM inventory_reader, inventory_operator, inventory_manager;

