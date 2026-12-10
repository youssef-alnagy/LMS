import { formatMoney, minMoney, toMoney, type MoneyInput } from "@/lib/money";

/**
 * FR-32, BR-05, BR-06: amount = min(days late × daily rate, cap), computed with decimal.js.
 * Returns a 2-decimal string; "0.00" means no fine row is created.
 */
export function fineAmount(daysLate: number, dailyRate: MoneyInput, cap: MoneyInput): string {
  if (daysLate <= 0) return "0.00";
  return formatMoney(minMoney(toMoney(dailyRate).times(daysLate), cap));
}

export function isChargeable(amount: string): boolean {
  return toMoney(amount).greaterThan(0);
}
