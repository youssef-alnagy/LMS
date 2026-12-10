import { z } from "zod";
import { msg } from "./messages";

/**
 * Reusable Zod building blocks (client-safe). Messages are translation keys (see messages.ts),
 * so the same schemas validate the browser form and the Route Handler.
 */

const REQUIRED = "validation.required";

/** Required trimmed string with a max length. */
export function requiredText(max: number, min = 1) {
  return z
    .string({ error: REQUIRED })
    .trim()
    .min(1, REQUIRED)
    .min(min, msg("validation.minLength", { min }))
    .max(max, msg("validation.maxLength", { max }));
}

/** Optional trimmed string; empty input becomes null. */
export function optionalText(max: number) {
  return z
    .string()
    .trim()
    .max(max, msg("validation.maxLength", { max }))
    .optional()
    .nullable()
    .transform((value) => (value ? value : null));
}

export const emailField = () =>
  z
    .string({ error: REQUIRED })
    .trim()
    .min(1, REQUIRED)
    .max(254, msg("validation.maxLength", { max: 254 }))
    .pipe(z.email("validation.invalidEmail"))
    .transform((value) => value.toLowerCase());

/** D-09: 8–72 characters, at least one letter and one digit. */
export const passwordField = () =>
  z
    .string({ error: REQUIRED })
    .min(1, REQUIRED)
    .refine(
      (value) => value.length >= 8 && value.length <= 72 && /[A-Za-z؀-ۿ]/.test(value) && /\d/.test(value),
      "validation.passwordPolicy",
    );

/** Optional phone: digits, spaces, +, -, parentheses; 7–30 characters. */
export const phoneField = () =>
  z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((value) => !value || /^[+\d][\d\s()-]{6,29}$/.test(value), "validation.invalidPhone")
    .transform((value) => (value ? value : null));

/** Positive integer id from a path segment or JSON (accepts numeric strings). */
export const idField = () =>
  z.coerce.number({ error: "validation.number" }).int("validation.integer").positive("validation.invalid");

/** Integer with bounds, accepting numeric strings from inputs/query strings. */
export function intField(min: number, max: number) {
  return z.coerce
    .number({ error: "validation.number" })
    .int("validation.integer")
    .min(min, msg("validation.min", { min }))
    .max(max, msg("validation.max", { max }));
}

/** Money as a 2-decimal string ("2.00"), accepting numbers or strings. */
export function moneyField(min: number, max: number) {
  return z
    .union([z.string(), z.number()], { error: REQUIRED })
    .transform((value) => String(value).trim())
    .refine((value) => value !== "", REQUIRED)
    .refine((value) => /^\d+(\.\d{1,2})?$/.test(value), "validation.moneyFormat")
    .refine((value) => Number(value) >= min, msg("validation.min", { min }))
    .refine((value) => Number(value) <= max, msg("validation.max", { max }))
    .transform((value) => Number(value).toFixed(2));
}

/** Calendar date `YYYY-MM-DD`. */
export const dateField = () =>
  z
    .string({ error: REQUIRED })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "validation.invalidDate")
    .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "validation.invalidDate");

/** Standard list query: page, limit, search, sortOrder. Features extend it. */
export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((value) => value || undefined),
  sortOrder: z.enum(["ASC", "DESC"]).optional(),
});
