import { z } from "zod";
import { intField } from "@/lib/validation/fields";
import { dateRangeQuery } from "@/lib/validation/date-range";

/** FR-39/FR-40 report types; also the `:type` path segment of the export route and the print page. */
export const REPORT_TYPES = ["most-borrowed", "loans", "fines-collected", "new-members"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];
export const reportTypeSchema = z.enum(REPORT_TYPES);

/** Every report: inclusive `from`/`to` in the library timezone. */
export const reportRangeQuery = dateRangeQuery;
export type ReportRangeQuery = z.input<typeof reportRangeQuery>;

/** most-borrowed also takes `limit` (default 10, max 100). */
export const mostBorrowedQuery = z
  .object({ from: reportRangeQuery.shape.from, to: reportRangeQuery.shape.to, limit: intField(1, 100).default(10) })
  .refine((value) => value.from <= value.to, { message: "validation.dateRange", path: ["to"] });
export type MostBorrowedQuery = z.input<typeof mostBorrowedQuery>;

/** GET /api/reports/:type/export?format=xlsx&from&to (Excel only; PDF is the browser print page, C-11). */
export const reportExportQuery = z
  .object({ format: z.literal("xlsx").default("xlsx"), from: reportRangeQuery.shape.from, to: reportRangeQuery.shape.to })
  .refine((value) => value.from <= value.to, { message: "validation.dateRange", path: ["to"] });
