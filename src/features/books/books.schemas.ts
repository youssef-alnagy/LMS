import { z } from "zod";
import { BOOK_LANGUAGES } from "@/constants/book-languages";
import { idField, intField, optionalText, paginationQuery, requiredText } from "@/lib/validation/fields";
import { msg } from "@/lib/validation/messages";
import { isValidIsbn, normalizeIsbn } from "./isbn";

const REQUIRED = "validation.required";
const CURRENT_YEAR = new Date().getFullYear();

/** ISBN-10/13 with checksum (FR-10); output is normalised. */
export const isbnField = () =>
  z
    .string({ error: REQUIRED })
    .trim()
    .min(1, REQUIRED)
    .transform(normalizeIsbn)
    .refine(isValidIsbn, "validation.isbn");

/** Optional year: empty input → null. */
const publicationYearField = () =>
  z
    .union([z.string(), z.number()])
    .optional()
    .nullable()
    .transform((value) => (value === undefined || value === null || String(value).trim() === "" ? null : Number(value)))
    .refine((value) => value === null || Number.isInteger(value), "validation.integer")
    .refine((value) => value === null || value >= 1000, msg("validation.min", { min: 1000 }))
    .refine((value) => value === null || value <= CURRENT_YEAR, msg("validation.max", { max: CURRENT_YEAR }));

/** Optional cover: `https://` URL or a local `/covers/…` path (max 500). Empty → null. */
export const coverUrlField = () =>
  z
    .string()
    .trim()
    .max(500, msg("validation.maxLength", { max: 500 }))
    .refine((value) => value === "" || isValidCoverUrl(value), "validation.invalid")
    .optional()
    .nullable()
    // Absent stays absent (no change on PATCH); "" / null clear the cover.
    .transform((value) => (value === undefined ? undefined : value ? value : null));

function isValidCoverUrl(value: string): boolean {
  if (/\s/.test(value)) return false;
  if (value.startsWith("/covers/")) return value.length > "/covers/".length && !value.includes("..");
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.length > 0;
  } catch {
    return false;
  }
}

export const createBookSchema = z.object({
  title: requiredText(300),
  isbn: isbnField(),
  authorIds: z.array(idField(), { error: "validation.selectAtLeastOne" }).min(1, "validation.selectAtLeastOne").max(20),
  categoryId: idField(),
  publisher: optionalText(200),
  publicationYear: publicationYearField(),
  language: z.enum(BOOK_LANGUAGES, { error: REQUIRED }),
  description: optionalText(5000),
  coverUrl: coverUrlField(),
  totalCopies: intField(1, 10000),
});
export type CreateBookInput = z.input<typeof createBookSchema>;
export type CreateBookBody = z.output<typeof createBookSchema>;

export const updateBookSchema = createBookSchema.partial();
export type UpdateBookBody = z.output<typeof updateBookSchema>;

export const listBooksQuery = paginationQuery.extend({
  categoryId: idField().optional(),
  /** Only books written by this author (the author details page). */
  authorId: idField().optional(),
  language: z.enum(BOOK_LANGUAGES).optional(),
  availability: z.enum(["available", "unavailable"]).optional(),
  sortBy: z.enum(["title", "publicationYear", "createdAt"]).optional(),
  includeArchived: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .optional()
    .transform((value) => value === true || value === "true"),
});
export type ListBooksQuery = z.input<typeof listBooksQuery>;
export type ListBooksParams = z.output<typeof listBooksQuery>;
