import { STAFF_ROLES } from "@/enums";
import { activeLoanLookupQuery } from "@/features/loans/loans.schemas";
import { loansService } from "@/features/loans/server/loans.service";
import { apiHandler } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: STAFF_ROLES, query: activeLoanLookupQuery }, async ({ query }) =>
  loansService.activeLookup(query.q),
);
