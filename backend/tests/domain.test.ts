import { describe, it, expect } from 'vitest';
import { AssetNumber, MoneyTzs, validateQuantityInvariant } from '../src/domain/value-objects.js';
import { mapPgError } from '../src/infrastructure/pg-error-mapper.js';
import { ConflictError, ValidationError } from '../src/domain/errors.js';
import { createEquipmentSchema, stockMovementSchema } from '../src/application/schemas.js';

describe('Domain Value Objects', () => {
  it('validates and normalizes AssetNumber format', () => {
    expect(AssetNumber.create('eq-000042').value).toBe('EQ-000042');
    expect(AssetNumber.create('EQ-000001-2').value).toBe('EQ-000001-2');
    expect(() => AssetNumber.create('BAD-12')).toThrow(ValidationError);
  });

  it('validates MoneyTzs non-negative precision', () => {
    expect(MoneyTzs.create(150000.456).amount).toBe(150000.46);
    expect(() => MoneyTzs.create(-10)).toThrow(ValidationError);
  });

  it('enforces INDIVIDUAL tracking quantity = 1 invariant', () => {
    expect(() => validateQuantityInvariant('INDIVIDUAL', 1)).not.toThrow();
    expect(() => validateQuantityInvariant('QUANTITY', 5)).not.toThrow();
    expect(() => validateQuantityInvariant('INDIVIDUAL', 3)).toThrow(ValidationError);
    expect(() => validateQuantityInvariant('QUANTITY', 0)).toThrow(ValidationError);
  });
});

describe('Boundary Schemas & PG Error Mapper', () => {
  it('strips/rejects unknown fields in strict schemas', () => {
    const parsed = createEquipmentSchema.safeParse({
      equipmentName: 'Camera',
      categoryId: '11111111-1111-4111-8111-111111111111',
      unexpectedField: 'hack',
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects zero quantity stock movements', () => {
    const res = stockMovementSchema.safeParse({
      movementType: 'RECEIPT',
      quantity: 0,
    });
    expect(res.success).toBe(false);
  });

  it('maps PostgreSQL unique and check errors to human-friendly domain errors', () => {
    const dup = mapPgError({ code: '23505', constraint: 'equipment_asset_number_key' });
    expect(dup).toBeInstanceOf(ConflictError);
    expect(dup.message).toContain('asset number');

    const chk = mapPgError({ code: '23514' });
    expect(chk).toBeInstanceOf(ValidationError);
  });
});

