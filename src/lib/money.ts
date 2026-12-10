import Decimal from "decimal.js";

/**
 * Money helpers (adapted from the toolkit-common money utilities).
 * Amounts are EGP with 2 decimals. Never use JS floats for arithmetic.
 */

export type MoneyInput = Decimal.Value;

/** Parses a money value (string from Postgres `numeric`, number, or Decimal). */
export function toMoney(value: MoneyInput): Decimal {
  return new Decimal(value);
}

/** Rounds half-up to 2 decimals. */
export function roundMoney(value: MoneyInput): Decimal {
  return new Decimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

/** Serialises to the wire/DB format: a string with exactly 2 decimals, e.g. "12.00". */
export function formatMoney(value: MoneyInput): string {
  return roundMoney(value).toFixed(2);
}

export function minMoney(a: MoneyInput, b: MoneyInput): Decimal {
  return Decimal.min(new Decimal(a), new Decimal(b));
}

export function sumMoney(values: readonly MoneyInput[]): Decimal {
  return values.reduce<Decimal>((acc, v) => acc.plus(v), new Decimal(0));
}
