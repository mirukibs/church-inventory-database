-- 01_audit_tables.sql
-- Immutable append-only audit log capturing field-level changes, actor, IP, and timestamp.

CREATE TABLE equipment_audit_log (
    audit_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    equipment_id UUID NOT NULL REFERENCES equipment(equipment_id) ON DELETE CASCADE,
    changed_field VARCHAR(64) NOT NULL,
    old_value VARCHAR(255),
    new_value VARCHAR(255),
    actor_user_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    ip_address VARCHAR(64),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_log_equipment ON equipment_audit_log(equipment_id, changed_at DESC);
CREATE INDEX idx_audit_log_changed_at ON equipment_audit_log(changed_at DESC);
