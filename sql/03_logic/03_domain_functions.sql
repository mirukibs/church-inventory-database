-- 03_domain_functions.sql
-- Transactional PL/pgSQL functions enforcing lifecycle, custody, movement, and stock ledger invariants.

CREATE OR REPLACE FUNCTION fn_next_asset_number()
RETURNS VARCHAR AS $$
DECLARE
    v_max_num INT;
BEGIN
    SELECT COALESCE(MAX((substring(asset_number FROM '^EQ-([0-9]+)')::INT)), 0)
    INTO v_max_num
    FROM equipment;

    RETURN 'EQ-' || LPAD((v_max_num + 1)::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fn_checkout_equipment(
    p_equipment_id UUID,
    p_movement_type movement_type_enum,
    p_from_location_id UUID,
    p_to_location_id UUID,
    p_destination_name VARCHAR,
    p_moved_by_person_id UUID,
    p_authorized_by_person_id UUID,
    p_recorded_by_user_id UUID,
    p_purpose TEXT,
    p_checkout_date DATE,
    p_expected_return_date DATE,
    p_notes TEXT
) RETURNS UUID AS $$
DECLARE
    v_equipment equipment%ROWTYPE;
    v_from_loc UUID;
    v_dest_name VARCHAR(255);
    v_movement_id UUID;
    v_movement_status movement_status_enum;
    v_actual_return DATE := NULL;
BEGIN
    SELECT * INTO v_equipment
    FROM equipment
    WHERE equipment_id = p_equipment_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Equipment not found' USING ERRCODE = 'P0001';
    END IF;

    IF v_equipment.status IN ('DISPOSED', 'RETIRED', 'LOST') THEN
        RAISE EXCEPTION 'Cannot move equipment with status %', v_equipment.status USING ERRCODE = 'P0001';
    END IF;

    IF p_movement_type IN ('EXTERNAL_CHECKOUT', 'BORROW_REQUEST') THEN
        IF EXISTS (
            SELECT 1 FROM equipment_movements
            WHERE equipment_id = p_equipment_id
              AND actual_return_date IS NULL
              AND movement_status = 'CHECKED_OUT'
        ) THEN
            RAISE EXCEPTION 'Equipment is already checked out and awaiting return' USING ERRCODE = 'P0001';
        END IF;
    END IF;

    v_from_loc := COALESCE(p_from_location_id, v_equipment.location_id);
    v_dest_name := COALESCE(NULLIF(TRIM(p_destination_name), ''), (SELECT name FROM locations WHERE location_id = p_to_location_id));

    IF v_dest_name IS NULL OR TRIM(v_dest_name) = '' THEN
        RAISE EXCEPTION 'Destination name or target location is required' USING ERRCODE = 'P0001';
    END IF;

    IF p_movement_type = 'INTERNAL_TRANSFER' THEN
        v_movement_status := 'RETURNED';
        v_actual_return := COALESCE(p_checkout_date, CURRENT_DATE);
    ELSIF p_movement_type = 'BORROW_REQUEST' THEN
        v_movement_status := 'REQUESTED';
    ELSE
        v_movement_status := 'CHECKED_OUT';
    END IF;

    INSERT INTO equipment_movements (
        equipment_id, movement_type, movement_status,
        from_location_id, to_location_id, destination_name,
        moved_by_person_id, authorized_by_person_id, recorded_by_user_id,
        purpose, checkout_date, expected_return_date, actual_return_date,
        condition_out, condition_in, notes
    ) VALUES (
        p_equipment_id, p_movement_type, v_movement_status,
        v_from_loc, p_to_location_id, v_dest_name,
        p_moved_by_person_id, p_authorized_by_person_id, p_recorded_by_user_id,
        p_purpose, COALESCE(p_checkout_date, CURRENT_DATE), p_expected_return_date, v_actual_return,
        v_equipment.condition,
        CASE WHEN p_movement_type = 'INTERNAL_TRANSFER' THEN v_equipment.condition ELSE NULL END,
        p_notes
    )
    RETURNING movement_id INTO v_movement_id;

    IF p_movement_type = 'INTERNAL_TRANSFER' AND p_to_location_id IS NOT NULL THEN
        UPDATE equipment
        SET location_id = p_to_location_id,
            status = COALESCE(status, 'IN_USE'::status_enum)
        WHERE equipment_id = p_equipment_id;
    ELSIF p_movement_type = 'EXTERNAL_CHECKOUT' THEN
        UPDATE equipment
        SET status = 'CHECKED_OUT'::status_enum
        WHERE equipment_id = p_equipment_id;
    END IF;

    RETURN v_movement_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fn_return_equipment(
    p_movement_id UUID,
    p_condition_in condition_enum,
    p_return_location_id UUID,
    p_notes TEXT,
    p_actor_user_id UUID
) RETURNS VOID AS $$
DECLARE
    v_mov equipment_movements%ROWTYPE;
BEGIN
    SELECT * INTO v_mov
    FROM equipment_movements
    WHERE movement_id = p_movement_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Movement record not found' USING ERRCODE = 'P0001';
    END IF;

    IF v_mov.movement_status <> 'CHECKED_OUT' OR v_mov.actual_return_date IS NOT NULL THEN
        RAISE EXCEPTION 'Only an active checkout can be returned' USING ERRCODE = 'P0001';
    END IF;

    UPDATE equipment_movements
    SET movement_status = 'RETURNED',
        actual_return_date = GREATEST(CURRENT_DATE, checkout_date),
        condition_in = COALESCE(p_condition_in, condition_out),
        to_location_id = COALESCE(p_return_location_id, from_location_id, to_location_id),
        notes = COALESCE(NULLIF(TRIM(p_notes), ''), notes)
    WHERE movement_id = p_movement_id;

    UPDATE equipment
    SET condition = COALESCE(p_condition_in, condition),
        location_id = COALESCE(p_return_location_id, v_mov.from_location_id, location_id),
        status = 'IN_USE'::status_enum
    WHERE equipment_id = v_mov.equipment_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fn_assign_equipment(
    p_equipment_id UUID,
    p_department_id UUID,
    p_custodian_person_id UUID,
    p_notes TEXT,
    p_actor_user_id UUID
) RETURNS UUID AS $$
DECLARE
    v_equipment equipment%ROWTYPE;
    v_assignment_id UUID;
BEGIN
    SELECT * INTO v_equipment
    FROM equipment
    WHERE equipment_id = p_equipment_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Equipment not found' USING ERRCODE = 'P0001';
    END IF;

    IF v_equipment.status IN ('DISPOSED', 'RETIRED') THEN
        RAISE EXCEPTION 'Cannot assign retired or disposed equipment' USING ERRCODE = 'P0001';
    END IF;

    UPDATE equipment_assignments
    SET released_date = GREATEST(CURRENT_DATE, assigned_date),
        condition_on_release = v_equipment.condition
    WHERE equipment_id = p_equipment_id
      AND released_date IS NULL;

    INSERT INTO equipment_assignments (
        equipment_id, department_id, custodian_person_id, assigned_by_user_id,
        assigned_date, condition_on_assign, notes
    ) VALUES (
        p_equipment_id, p_department_id, p_custodian_person_id, p_actor_user_id,
        CURRENT_DATE, v_equipment.condition, p_notes
    )
    RETURNING assignment_id INTO v_assignment_id;

    UPDATE equipment
    SET department_id = p_department_id,
        custodian_person_id = p_custodian_person_id,
        status = COALESCE(status, 'IN_USE'::status_enum)
    WHERE equipment_id = p_equipment_id;

    RETURN v_assignment_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fn_record_stock_movement(
    p_consumable_id UUID,
    p_movement_type stock_movement_type_enum,
    p_quantity INT,
    p_department_id UUID,
    p_person_id UUID,
    p_actor_user_id UUID,
    p_reference_note TEXT
) RETURNS UUID AS $$
DECLARE
    v_item consumable_items%ROWTYPE;
    v_delta INT;
    v_new_qty INT;
    v_stock_movement_id UUID;
BEGIN
    IF p_quantity = 0 THEN
        RAISE EXCEPTION 'Stock movement quantity cannot be zero' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_item
    FROM consumable_items
    WHERE consumable_id = p_consumable_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Consumable item not found' USING ERRCODE = 'P0001';
    END IF;

    IF p_movement_type IN ('RECEIPT', 'RETURN') THEN
        v_delta := ABS(p_quantity);
    ELSIF p_movement_type IN ('ISSUE', 'LOSS', 'TRANSFER') THEN
        v_delta := -ABS(p_quantity);
    ELSE
        v_delta := p_quantity;
    END IF;

    v_new_qty := v_item.current_quantity + v_delta;

    IF v_new_qty < 0 THEN
        RAISE EXCEPTION 'Insufficient stock: available %, attempted change %', v_item.current_quantity, v_delta USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO stock_movements (
        consumable_id, movement_type, quantity_delta, resulting_quantity,
        department_id, person_id, recorded_by_user_id, reference_note
    ) VALUES (
        p_consumable_id, p_movement_type, v_delta, v_new_qty,
        p_department_id, p_person_id, p_actor_user_id, p_reference_note
    )
    RETURNING stock_movement_id INTO v_stock_movement_id;

    UPDATE consumable_items
    SET current_quantity = v_new_qty
    WHERE consumable_id = p_consumable_id;

    RETURN v_stock_movement_id;
END;
$$ LANGUAGE plpgsql;

