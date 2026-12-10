import { STAFF_ROLES } from "@/enums";
import { issueLoanSchema, listLoansQuery } from "@/features/loans/loans.schemas";
import { loansService } from "@/features/loans/server/loans.service";
import { apiHandler, created } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: STAFF_ROLES, query: listLoansQuery }, async ({ query }) => loansService.list(query));

export const POST = apiHandler({ roles: STAFF_ROLES, body: issueLoanSchema }, async ({ body, user }) =>
  created(await loansService.issue(user.id, body)),
);
