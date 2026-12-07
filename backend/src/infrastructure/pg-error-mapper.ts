import { ConflictError, DomainError, ValidationError } from '../domain/errors.js';

interface PgLikeError {
  code?: string;
  constraint?: string;
  detail?: string;
  message?: string;
}

const UNIQUE_MESSAGES: Record<string, string> = {
  equipment_asset_number_key: 'An equipment item with that asset number already exists.',
  equipment_asset_tag_key: 'An equipment item with that physical asset tag is already registered.',
  users_email_key: 'A user account with this email address already exists.',
  departments_name_key: 'A department with this name already exists.',
  departments_code_key: 'A department with this code already exists.',
  consumable_items_sku_key: 'A consumable item with this SKU already exists.',
  uq_location_name_parent: 'A location with this name already exists under the selected parent.',
  uq_category_name_parent: 'A category with this name already exists under the selected parent.',
  ux_active_assignment_per_equipment:
    'This equipment item already has an active custody assignment.',
};

export function mapPgError(err: unknown): Error {
  if (err instanceof DomainError) return err;
  const pgErr = err as PgLikeError;
  if (!pgErr || typeof pgErr !== 'object' || !pgErr.code) {
    return err instanceof Error ? err : new Error('Unexpected database error');
  }

  switch (pgErr.code) {
    case '23505': {
      const msg =
        (pgErr.constraint && UNIQUE_MESSAGES[pgErr.constraint]) ||
        'A duplicate record already exists with this unique identifier.';
      return new ConflictError(msg);
    }
    case '23503':
      return new ValidationError(
        'Referenced record does not exist or is currently in use by dependent records.',
      );
    case '23514':
      return new ValidationError(
        'Submitted values violate a database integrity rule (check quantities, dates, or costs).',
      );
    case '22P02':
      return new ValidationError('Invalid identifier or data format supplied.');
    case 'P0001':
      return new ValidationError(pgErr.message ?? 'Operation rejected by domain validation.');
    default:
      return err instanceof Error ? err : new Error('Database operation failed');
  }
}

