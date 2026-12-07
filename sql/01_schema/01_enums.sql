-- 01_enums.sql
-- Static enum definitions for the Church Asset Management & Tracking System

CREATE TYPE tracking_method_enum AS ENUM (
    'INDIVIDUAL',
    'QUANTITY'
);

CREATE TYPE condition_enum AS ENUM (
    'GOOD',
    'NEEDS_REPAIR',
    'BROKEN',
    'UNKNOWN'
);

CREATE TYPE status_enum AS ENUM (
    'IN_USE',
    'IN_STORAGE',
    'CHECKED_OUT',
    'UNDER_MAINTENANCE',
    'LOST',
    'RETIRED',
    'DISPOSED'
);

CREATE TYPE ownership_enum AS ENUM (
    'CHURCH',
    'PERSONAL',
    'BORROWED'
);

CREATE TYPE acquisition_source_enum AS ENUM (
    'PURCHASE',
    'DONATION',
    'GRANT',
    'MINISTRY_PROJECT',
    'OTHER'
);

CREATE TYPE location_type_enum AS ENUM (
    'CAMPUS',
    'BUILDING',
    'ROOM',
    'STORAGE',
    'EXTERNAL'
);

CREATE TYPE movement_type_enum AS ENUM (
    'INTERNAL_TRANSFER',
    'EXTERNAL_CHECKOUT',
    'BORROW_REQUEST'
);

CREATE TYPE movement_status_enum AS ENUM (
    'REQUESTED',
    'APPROVED',
    'CHECKED_OUT',
    'RETURNED',
    'REJECTED',
    'CANCELLED'
);

CREATE TYPE maintenance_type_enum AS ENUM (
    'CORRECTIVE',
    'PREVENTIVE',
    'INSPECTION'
);

CREATE TYPE maintenance_status_enum AS ENUM (
    'SCHEDULED',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED'
);

CREATE TYPE incident_type_enum AS ENUM (
    'DAMAGE',
    'LOSS',
    'THEFT',
    'MALFUNCTION'
);

CREATE TYPE incident_status_enum AS ENUM (
    'REPORTED',
    'INVESTIGATING',
    'RESOLVED',
    'CLOSED'
);

CREATE TYPE stock_movement_type_enum AS ENUM (
    'RECEIPT',
    'ISSUE',
    'RETURN',
    'TRANSFER',
    'ADJUSTMENT',
    'LOSS'
);

CREATE TYPE user_role_enum AS ENUM (
    'ADMIN',
    'INVENTORY_MANAGER',
    'DEPARTMENT_LEAD',
    'STOREKEEPER',
    'AUDITOR',
    'VIEWER'
);
