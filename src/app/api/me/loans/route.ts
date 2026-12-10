import { UserRole } from "@/enums";
import { memberLoansQuery } from "@/features/loans/loans.schemas";
import { loansService } from "@/features/loans/server/loans.service";
import { apiHandler } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: [UserRole.MEMBER], query: memberLoansQuery }, async ({ query, user }) =>
  loansService.listForMember(user.id, query),
);
