import { z } from "zod";
import { dateField } from "./fields";

/** Inclusive `from`/`to` calendar dates (library timezone) with `from ≤ to`. Both required. */
export const dateRangeQuery = z
  .object({ from: dateField(), to: dateField() })
  .refine((value) => value.from <= value.to, { message: "validation.dateRange", path: ["to"] });

/** Same rule when both ends are optional (filters). */
export const optionalDateRange = {
  from: dateField().optional(),
  to: dateField().optional(),
};
export function refineOptionalRange<T extends { from?: string; to?: string }>(value: T): boolean {
  return !value.from || !value.to || value.from <= value.to;
}
