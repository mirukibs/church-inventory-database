# Entity-Relationship (ER) Model (V2 Full System)

This ER diagram maps the complete normalized PostgreSQL schema for the Church Asset Management & Tracking System across fixed assets, locations, custody assignments, movements, maintenance, incidents, consumables stock, RBAC users, and audit logs.

## Database Schema Diagram

```mermaid
erDiagram
    people {
        uuid person_id PK
        varchar name
        varchar phone_number
        varchar email UK
        boolean is_active
        timestamptz created_at
    }

    departments {
        uuid department_id PK
        varchar code UK
        varchar name UK
        text description
        boolean is_active
        timestamptz created_at
    }

    locations {
        uuid location_id PK
        varchar name
        location_type_enum location_type
        uuid parent_location_id FK "Nullable"
        text description
        boolean is_active
        timestamptz created_at
    }

    categories {
        uuid category_id PK
        varchar name
        uuid parent_category_id FK "Nullable"
    }

    users {
        uuid user_id PK
        varchar email UK
        text password_hash
        varchar full_name
        user_role_enum role
        uuid department_id FK "Nullable"
        uuid person_id FK "Nullable"
        boolean is_active
    }

    refresh_tokens {
        uuid token_id PK
        uuid user_id FK
        varchar token_hash UK
        uuid family_id
        timestamptz expires_at
        timestamptz revoked_at
        uuid replaced_by_token_id FK
    }

    equipment {
        uuid equipment_id PK
        varchar asset_number UK
        varchar asset_tag UK
        varchar serial_number
        varchar equipment_name
        uuid category_id FK
        varchar brand
        varchar model
        text specifications
        tracking_method_enum tracking_method
        int quantity
        condition_enum condition
        status_enum status
        ownership_enum ownership
        uuid owner_person_id FK
        uuid department_id FK
        uuid custodian_person_id FK
        uuid location_id FK
        acquisition_source_enum acquisition_source
        varchar supplier_or_donor
        numeric purchase_price_tzs
        date purchase_date
        date warranty_expiry_date
    }

    equipment_assignments {
        uuid assignment_id PK
        uuid equipment_id FK
        uuid department_id FK
        uuid custodian_person_id FK
        uuid assigned_by_user_id FK
        date assigned_date
        date released_date
        condition_enum condition_on_assign
        condition_enum condition_on_release
    }

    equipment_movements {
        uuid movement_id PK
        uuid equipment_id FK
        movement_type_enum movement_type
        movement_status_enum movement_status
        uuid from_location_id FK
        uuid to_location_id FK
        varchar destination_name
        uuid moved_by_person_id FK
        uuid authorized_by_person_id FK
        uuid recorded_by_user_id FK
        date checkout_date
        date expected_return_date
        date actual_return_date
        condition_enum condition_out
        condition_enum condition_in
    }

    maintenance_records {
        uuid maintenance_id PK
        uuid equipment_id FK
        maintenance_type_enum maintenance_type
        maintenance_status_enum status
        date reported_date
        date scheduled_date
        date completed_date
        text problem_description
        varchar service_provider
        numeric cost_tzs
        condition_enum condition_before
        condition_enum condition_after
    }

    incident_reports {
        uuid incident_id PK
        uuid equipment_id FK
        incident_type_enum incident_type
        incident_status_enum status
        date incident_date
        uuid location_id FK
        uuid reported_by_person_id FK
        uuid responsible_person_id FK
        text description
        numeric estimated_loss_tzs
    }

    consumable_items {
        uuid consumable_id PK
        varchar sku UK
        varchar item_name
        uuid category_id FK
        varchar unit_of_measure
        int current_quantity
        int reorder_level
        numeric unit_cost_tzs
        uuid location_id FK
        uuid department_id FK
    }

    stock_movements {
        uuid stock_movement_id PK
        uuid consumable_id FK
        stock_movement_type_enum movement_type
        int quantity_delta
        int resulting_quantity
        uuid department_id FK
        uuid person_id FK
        uuid recorded_by_user_id FK
        timestamptz movement_date
    }

    equipment_audit_log {
        uuid audit_id PK
        uuid equipment_id FK
        varchar changed_field
        varchar old_value
        varchar new_value
        uuid actor_user_id FK
        varchar ip_address
        timestamptz changed_at
    }

    people ||--o{ equipment : "owns / custody"
    departments ||--o{ equipment : "assigned"
    locations ||--o{ equipment : "houses"
    locations ||--o{ locations : "parent of"
    categories ||--o{ categories : "parent of"
    categories ||--o{ equipment : "categorizes"
    users ||--o{ refresh_tokens : "rotates"
    equipment ||--o{ equipment_assignments : "custody log"
    equipment ||--o{ equipment_movements : "moved / checked out"
    equipment ||--o{ maintenance_records : "serviced"
    equipment ||--o{ incident_reports : "incidents"
    equipment ||--o{ equipment_audit_log : "audited"
    consumable_items ||--o{ stock_movements : "stock ledger"
```
