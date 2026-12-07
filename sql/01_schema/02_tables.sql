-- 02_tables.sql
-- Physical table definitions using UUID primary keys and strict integrity constraints.
-- Requires 01_enums.sql to be executed first.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==========================================
-- 1. PEOPLE (Custodians, Owners, Requesters)
-- ==========================================
CREATE TABLE people (
    person_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    phone_number VARCHAR(50),
    email VARCHAR(255) UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 2. DEPARTMENTS (Official Custodians)
-- ==========================================
CREATE TABLE departments (
    department_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(32) UNIQUE,
    name VARCHAR(255) UNIQUE NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 3. LOCATIONS (Hierarchical Rooms & Venues)
-- ==========================================
CREATE TABLE locations (
    location_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    location_type location_type_enum NOT NULL DEFAULT 'ROOM',
    parent_location_id UUID REFERENCES locations(location_id) ON DELETE RESTRICT,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_location_name_parent UNIQUE NULLS NOT DISTINCT (name, parent_location_id)
);

-- ==========================================
-- 4. CATEGORIES (Normalized Taxonomy)
-- ==========================================
CREATE TABLE categories (
    category_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    parent_category_id UUID REFERENCES categories(category_id) ON DELETE RESTRICT,
    CONSTRAINT uq_category_name_parent UNIQUE NULLS NOT DISTINCT (name, parent_category_id)
);

-- ==========================================
-- 5. USERS (Application RBAC Accounts)
-- ==========================================
CREATE TABLE users (
    user_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role user_role_enum NOT NULL DEFAULT 'VIEWER',
    department_id UUID REFERENCES departments(department_id) ON DELETE SET NULL,
    person_id UUID REFERENCES people(person_id) ON DELETE SET NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 6. REFRESH TOKENS (Rotation & Theft Detection)
-- ==========================================
CREATE TABLE refresh_tokens (
    token_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    token_hash VARCHAR(128) UNIQUE NOT NULL,
    family_id UUID NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    replaced_by_token_id UUID REFERENCES refresh_tokens(token_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 7. EQUIPMENT (Master Fixed Asset Registry)
-- ==========================================
CREATE TABLE equipment (
    equipment_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Identifiers
    asset_number VARCHAR(50) UNIQUE NOT NULL,
    asset_tag VARCHAR(100) UNIQUE,
    serial_number VARCHAR(255),

    -- Descriptors
    equipment_name VARCHAR(255) NOT NULL,
    category_id UUID NOT NULL REFERENCES categories(category_id) ON DELETE RESTRICT,
    brand VARCHAR(100),
    model VARCHAR(100),
    specifications TEXT,

    -- Tracking & Operational State
    tracking_method tracking_method_enum NOT NULL,
    quantity INT NOT NULL,
    condition condition_enum NOT NULL DEFAULT 'UNKNOWN',
    status status_enum,

    -- Ownership, Custody & Physical Location
    ownership ownership_enum NOT NULL DEFAULT 'CHURCH',
    owner_person_id UUID REFERENCES people(person_id) ON DELETE SET NULL,
    department_id UUID REFERENCES departments(department_id) ON DELETE RESTRICT,
    custodian_person_id UUID REFERENCES people(person_id) ON DELETE SET NULL,
    location_id UUID REFERENCES locations(location_id) ON DELETE RESTRICT,

    -- Procurement, Warranty & Disposal
    acquisition_source acquisition_source_enum NOT NULL DEFAULT 'PURCHASE',
    supplier_or_donor VARCHAR(255),
    invoice_reference VARCHAR(100),
    funding_source VARCHAR(150),
    purchase_price_tzs NUMERIC(14,2),
    purchase_date DATE,
    warranty_expiry_date DATE,
    notes TEXT,
    retired_at TIMESTAMPTZ,
    disposal_reason TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Constraints
    CONSTRAINT chk_quantity_positive CHECK (quantity > 0),
    CONSTRAINT chk_individual_quantity CHECK (
        (tracking_method = 'INDIVIDUAL' AND quantity = 1) OR
        (tracking_method = 'QUANTITY' AND quantity >= 1)
    ),
    CONSTRAINT chk_purchase_price_non_negative CHECK (purchase_price_tzs IS NULL OR purchase_price_tzs >= 0)
);

-- ==========================================
-- 8. EQUIPMENT ASSIGNMENTS (Custody History)
-- ==========================================
CREATE TABLE equipment_assignments (
    assignment_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    equipment_id UUID NOT NULL REFERENCES equipment(equipment_id) ON DELETE CASCADE,
    department_id UUID NOT NULL REFERENCES departments(department_id) ON DELETE RESTRICT,
    custodian_person_id UUID REFERENCES people(person_id) ON DELETE SET NULL,
    assigned_by_user_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    assigned_date DATE NOT NULL DEFAULT CURRENT_DATE,
    released_date DATE,
    condition_on_assign condition_enum,
    condition_on_release condition_enum,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_released_after_assigned CHECK (released_date IS NULL OR released_date >= assigned_date)
);

-- ==========================================
-- 9. EQUIPMENT MOVEMENTS (Transfers & Checkouts)
-- ==========================================
CREATE TABLE equipment_movements (
    movement_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    equipment_id UUID NOT NULL REFERENCES equipment(equipment_id) ON DELETE CASCADE,
    movement_type movement_type_enum NOT NULL DEFAULT 'EXTERNAL_CHECKOUT',
    movement_status movement_status_enum NOT NULL DEFAULT 'CHECKED_OUT',

    from_location_id UUID REFERENCES locations(location_id) ON DELETE SET NULL,
    to_location_id UUID REFERENCES locations(location_id) ON DELETE SET NULL,
    destination_name VARCHAR(255) NOT NULL,

    moved_by_person_id UUID NOT NULL REFERENCES people(person_id) ON DELETE RESTRICT,
    authorized_by_person_id UUID REFERENCES people(person_id) ON DELETE SET NULL,
    recorded_by_user_id UUID REFERENCES users(user_id) ON DELETE SET NULL,

    purpose TEXT,
    checkout_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expected_return_date DATE,
    actual_return_date DATE,
    condition_out condition_enum,
    condition_in condition_enum,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_return_after_checkout CHECK (actual_return_date IS NULL OR actual_return_date >= checkout_date),
    CONSTRAINT chk_expected_after_checkout CHECK (expected_return_date IS NULL OR expected_return_date >= checkout_date)
);

-- ==========================================
-- 10. MAINTENANCE RECORDS (Repairs & Preventive)
-- ==========================================
CREATE TABLE maintenance_records (
    maintenance_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    equipment_id UUID NOT NULL REFERENCES equipment(equipment_id) ON DELETE CASCADE,
    maintenance_type maintenance_type_enum NOT NULL DEFAULT 'CORRECTIVE',
    status maintenance_status_enum NOT NULL DEFAULT 'IN_PROGRESS',
    reported_date DATE NOT NULL DEFAULT CURRENT_DATE,
    scheduled_date DATE,
    completed_date DATE,
    problem_description TEXT NOT NULL,
    diagnosis TEXT,
    work_performed TEXT,
    service_provider VARCHAR(255),
    cost_tzs NUMERIC(14,2) NOT NULL DEFAULT 0,
    condition_before condition_enum,
    condition_after condition_enum,
    reported_by_person_id UUID REFERENCES people(person_id) ON DELETE SET NULL,
    recorded_by_user_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_maintenance_cost_non_negative CHECK (cost_tzs >= 0),
    CONSTRAINT chk_maintenance_completed_after_reported CHECK (completed_date IS NULL OR completed_date >= reported_date)
);

-- ==========================================
-- 11. INCIDENT REPORTS (Damage, Loss, Theft)
-- ==========================================
CREATE TABLE incident_reports (
    incident_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    equipment_id UUID NOT NULL REFERENCES equipment(equipment_id) ON DELETE CASCADE,
    incident_type incident_type_enum NOT NULL,
    status incident_status_enum NOT NULL DEFAULT 'REPORTED',
    incident_date DATE NOT NULL DEFAULT CURRENT_DATE,
    location_id UUID REFERENCES locations(location_id) ON DELETE SET NULL,
    reported_by_person_id UUID REFERENCES people(person_id) ON DELETE SET NULL,
    responsible_person_id UUID REFERENCES people(person_id) ON DELETE SET NULL,
    recorded_by_user_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    description TEXT NOT NULL,
    estimated_loss_tzs NUMERIC(14,2),
    resolution_notes TEXT,
    resolved_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_incident_loss_non_negative CHECK (estimated_loss_tzs IS NULL OR estimated_loss_tzs >= 0),
    CONSTRAINT chk_incident_resolved_after_date CHECK (resolved_date IS NULL OR resolved_date >= incident_date)
);

-- ==========================================
-- 12. CONSUMABLE ITEMS (Stock Catalog)
-- ==========================================
CREATE TABLE consumable_items (
    consumable_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sku VARCHAR(64) UNIQUE NOT NULL,
    item_name VARCHAR(255) NOT NULL,
    category_id UUID REFERENCES categories(category_id) ON DELETE RESTRICT,
    unit_of_measure VARCHAR(50) NOT NULL DEFAULT 'pcs',
    current_quantity INT NOT NULL DEFAULT 0,
    reorder_level INT NOT NULL DEFAULT 5,
    unit_cost_tzs NUMERIC(14,2),
    location_id UUID REFERENCES locations(location_id) ON DELETE SET NULL,
    department_id UUID REFERENCES departments(department_id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_consumable_qty_non_negative CHECK (current_quantity >= 0),
    CONSTRAINT chk_consumable_reorder_non_negative CHECK (reorder_level >= 0),
    CONSTRAINT chk_consumable_cost_non_negative CHECK (unit_cost_tzs IS NULL OR unit_cost_tzs >= 0)
);

-- ==========================================
-- 13. STOCK MOVEMENTS (Append-Only Ledger)
-- ==========================================
CREATE TABLE stock_movements (
    stock_movement_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    consumable_id UUID NOT NULL REFERENCES consumable_items(consumable_id) ON DELETE CASCADE,
    movement_type stock_movement_type_enum NOT NULL,
    quantity_delta INT NOT NULL,
    resulting_quantity INT NOT NULL,
    department_id UUID REFERENCES departments(department_id) ON DELETE SET NULL,
    person_id UUID REFERENCES people(person_id) ON DELETE SET NULL,
    recorded_by_user_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    reference_note TEXT,
    movement_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_stock_delta_nonzero CHECK (quantity_delta <> 0),
    CONSTRAINT chk_stock_resulting_non_negative CHECK (resulting_quantity >= 0)
);
