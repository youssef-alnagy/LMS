import { z } from "zod";
import { LoanStatus, enumValues } from "@/enums";
import { isbnField } from "@/features/books/books.schemas";
import { dateField, idField, paginationQuery } from "@/lib/validation/fields";

/** POST /api/loans — by ISBN (desk scanner) or by book id. */
export const issueLoanSchema = z.union([
  z.object({ memberId: idField(), isbn: isbnField() }),
  z.object({ memberId: idField(), bookId: idField() }),
]);
export type IssueLoanBody = z.output<typeof issueLoanSchema>;

/** Form used at the desk (always by ISBN). */
export const issueByIsbnSchema = z.object({ memberId: idField(), isbn: isbnField() });
export type IssueByIsbnInput = z.input<typeof issueByIsbnSchema>;

export const listLoansQuery = paginationQuery.extend({
  status: z.enum(enumValues(LoanStatus)).optional(),
  memberId: idField().optional(),
  bookId: idField().optional(),
  dueBefore: dateField().optional(),
  sortBy: z.enum(["issueDate", "dueDate", "id"]).optional(),
});
export type ListLoansQuery = z.input<typeof listLoansQuery>;
export type ListLoansParams = z.output<typeof listLoansQuery>;

/** GET /api/me/loans and GET /api/members/:id/loans. */
export const memberLoansQuery = paginationQuery.extend({
  scope: z.enum(["current", "history"]).default("current"),
});
export type MemberLoansQuery = z.input<typeof memberLoansQuery>;
export type MemberLoansParams = z.output<typeof memberLoansQuery>;

/** GET /api/loans/active-lookup?q= — ISBN or loan number (UC-11 step 1). */
export const activeLoanLookupQuery = z.object({
  q: z.string({ error: "validation.required" }).trim().min(1, "validation.required").max(30),
});
export type ActiveLoanLookupQuery = z.input<typeof activeLoanLookupQuery>;
