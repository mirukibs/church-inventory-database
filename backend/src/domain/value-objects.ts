import { ValidationError } from './errors.js';
import type { TrackingMethod } from './types.js';

export class AssetNumber {
  private static readonly PATTERN = /^EQ-\d{6,}(?:-\d+)?$/;
  public readonly value: string;

  private constructor(raw: string) {
    this.value = raw;
  }

  static create(raw: string): AssetNumber {
    const trimmed = raw.trim().toUpperCase();
    if (!AssetNumber.PATTERN.test(trimmed)) {
      throw new ValidationError(
        `Invalid asset number '${raw}'. Expected format like EQ-000001 or EQ-000001-1.`,
      );
    }
    return new AssetNumber(trimmed);
  }
}

export class MoneyTzs {
  public readonly amount: number;

  private constructor(amount: number) {
    this.amount = amount;
  }

  static create(value: number): MoneyTzs {
    if (!Number.isFinite(value) || value < 0) {
      throw new ValidationError('Monetary amount in TZS must be a non-negative number.');
    }
    return new MoneyTzs(Math.round(value * 100) / 100);
  }
}

export function validateQuantityInvariant(trackingMethod: TrackingMethod, quantity: number): void {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new ValidationError('Quantity must be a positive whole number.');
  }
  if (trackingMethod === 'INDIVIDUAL' && quantity !== 1) {
    throw new ValidationError(
      'Equipment tracked as INDIVIDUAL must have quantity equal to 1. Use QUANTITY tracking for bulk items.',
    );
  }
}

