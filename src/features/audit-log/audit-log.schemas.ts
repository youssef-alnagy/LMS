import { z } from "zod";
import { AuditAction, enumValues } from "@/enums";
import { idField, paginationQuery } from "@/lib/validation/fields";
import { optionalDateRange, refineOptionalRange } from "@/lib/validation/date-range";

/** GET /api/audit-logs (FR-42): newest first. */
export const listAuditLogsQuery = paginationQuery
  .extend({
    action: z.enum(enumValues(AuditAction)).optional(),
    actorId: idField().optional(),
    ...optionalDateRange,
  })
  .refine(refineOptionalRange, { message: "validation.dateRange", path: ["to"] });
export type ListAuditLogsQuery = z.input<typeof listAuditLogsQuery>;
export type ListAuditLogsParams = z.output<typeof listAuditLogsQuery>;
