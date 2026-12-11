import { z } from "zod";
import { FineStatus, enumValues } from "@/enums";
import { idField, paginationQuery, requiredText } from "@/lib/validation/fields";

export const listFinesQuery = paginationQuery.extend({
  status: z.enum(enumValues(FineStatus)).optional(),
  memberId: idField().optional(),
  sortBy: z.enum(["createdAt", "amount", "paidAt"]).optional(),
});
export type ListFinesQuery = z.input<typeof listFinesQuery>;
export type ListFinesParams = z.output<typeof listFinesQuery>;

export const myFinesQuery = paginationQuery.extend({
  status: z.enum(enumValues(FineStatus)).optional(),
});
export type MyFinesQuery = z.input<typeof myFinesQuery>;
export type MyFinesParams = z.output<typeof myFinesQuery>;

/** FR-35: Admin waiver with a reason (3–500 characters). */
export const waiveFineSchema = z.object({ reason: requiredText(500, 3) });
export type WaiveFineBody = z.output<typeof waiveFineSchema>;
