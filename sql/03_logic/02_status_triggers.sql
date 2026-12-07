-- 02_status_triggers.sql
-- Automated updated_at maintenance and equipment audit trail triggers.

CREATE OR REPLACE FUNCTION trg_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_equipment_updated_at
BEFORE UPDATE ON equipment
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

CREATE TRIGGER trigger_movements_updated_at
BEFORE UPDATE ON equipment_movements
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

CREATE TRIGGER trigger_maintenance_updated_at
BEFORE UPDATE ON maintenance_records
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

CREATE TRIGGER trigger_incidents_updated_at
BEFORE UPDATE ON incident_reports
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

CREATE TRIGGER trigger_consumables_updated_at
BEFORE UPDATE ON consumable_items
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

CREATE TRIGGER trigger_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

CREATE OR REPLACE FUNCTION trg_log_equipment_changes()
RETURNS TRIGGER AS $$
DECLARE
    v_actor_id UUID;
    v_client_ip VARCHAR(64);
BEGIN
    BEGIN
        v_actor_id := NULLIF(current_setting('app.current_user_id', true), '')::UUID;
    EXCEPTION WHEN OTHERS THEN
        v_actor_id := NULL;
    END;

    v_client_ip := NULLIF(current_setting('app.client_ip', true), '');

    IF OLD.condition IS DISTINCT FROM NEW.condition THEN
        INSERT INTO equipment_audit_log (equipment_id, changed_field, old_value, new_value, actor_user_id, ip_address)
        VALUES (NEW.equipment_id, 'condition', OLD.condition::TEXT, NEW.condition::TEXT, v_actor_id, v_client_ip);
    END IF;

    IF OLD.status IS DISTINCT FROM NEW.status THEN
        INSERT INTO equipment_audit_log (equipment_id, changed_field, old_value, new_value, actor_user_id, ip_address)
        VALUES (NEW.equipment_id, 'status', OLD.status::TEXT, NEW.status::TEXT, v_actor_id, v_client_ip);
    END IF;

    IF OLD.location_id IS DISTINCT FROM NEW.location_id THEN
        INSERT INTO equipment_audit_log (equipment_id, changed_field, old_value, new_value, actor_user_id, ip_address)
        VALUES (NEW.equipment_id, 'location_id', OLD.location_id::TEXT, NEW.location_id::TEXT, v_actor_id, v_client_ip);
    END IF;

    IF OLD.department_id IS DISTINCT FROM NEW.department_id THEN
        INSERT INTO equipment_audit_log (equipment_id, changed_field, old_value, new_value, actor_user_id, ip_address)
        VALUES (NEW.equipment_id, 'department_id', OLD.department_id::TEXT, NEW.department_id::TEXT, v_actor_id, v_client_ip);
    END IF;

    IF OLD.custodian_person_id IS DISTINCT FROM NEW.custodian_person_id THEN
        INSERT INTO equipment_audit_log (equipment_id, changed_field, old_value, new_value, actor_user_id, ip_address)
        VALUES (NEW.equipment_id, 'custodian_person_id', OLD.custodian_person_id::TEXT, NEW.custodian_person_id::TEXT, v_actor_id, v_client_ip);
    END IF;

    IF OLD.asset_tag IS DISTINCT FROM NEW.asset_tag THEN
        INSERT INTO equipment_audit_log (equipment_id, changed_field, old_value, new_value, actor_user_id, ip_address)
        VALUES (NEW.equipment_id, 'asset_tag', OLD.asset_tag, NEW.asset_tag, v_actor_id, v_client_ip);
    END IF;

    IF OLD.ownership IS DISTINCT FROM NEW.ownership THEN
        INSERT INTO equipment_audit_log (equipment_id, changed_field, old_value, new_value, actor_user_id, ip_address)
        VALUES (NEW.equipment_id, 'ownership', OLD.ownership::TEXT, NEW.ownership::TEXT, v_actor_id, v_client_ip);
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_equipment_audit
AFTER UPDATE ON equipment
FOR EACH ROW
EXECUTE FUNCTION trg_log_equipment_changes();
