import { z } from "zod";
import { optionalText, paginationQuery, requiredText } from "@/lib/validation/fields";
import { msg } from "@/lib/validation/messages";

const CURRENT_YEAR = new Date().getFullYear();

/** Optional calendar year (1…current year). Empty input becomes null; absent stays absent on PATCH. */
const yearField = () =>
  z
    .union([z.string(), z.number()])
    .optional()
    .nullable()
    .transform((value) =>
      value === undefined ? undefined : value === null || String(value).trim() === "" ? null : Number(value),
    )
    .refine((value) => value == null || Number.isInteger(value), "validation.integer")
    .refine((value) => value == null || value >= 1, msg("validation.min", { min: 1 }))
    .refine((value) => value == null || value <= CURRENT_YEAR, msg("validation.max", { max: CURRENT_YEAR }));

const authorFields = z.object({
  name: requiredText(150),
  biography: optionalText(5000),
  nationality: optionalText(100),
  birthYear: yearField(),
  deathYear: yearField(),
  /** One notable achievement per line. */
  achievements: optionalText(5000),
});

/** An author cannot die before being born. */
function deathNotBeforeBirth(
  value: { birthYear?: number | null | undefined; deathYear?: number | null | undefined },
  ctx: z.RefinementCtx,
) {
  const { birthYear, deathYear } = value;
  if (birthYear && deathYear && deathYear < birthYear) {
    ctx.addIssue({ code: "custom", path: ["deathYear"], message: "authors.validation.deathBeforeBirth" });
  }
}

export const createAuthorSchema = authorFields.superRefine(deathNotBeforeBirth);
export type CreateAuthorInput = z.input<typeof createAuthorSchema>;
export type CreateAuthorBody = z.output<typeof createAuthorSchema>;

export const updateAuthorSchema = authorFields.partial().superRefine(deathNotBeforeBirth);
export type UpdateAuthorBody = z.output<typeof updateAuthorSchema>;

export const listAuthorsQuery = paginationQuery;
export type ListAuthorsQuery = z.input<typeof listAuthorsQuery>;
