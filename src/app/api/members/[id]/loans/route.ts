import { z } from "zod";
import { STAFF_ROLES } from "@/enums";
import { memberLoansQuery } from "@/features/loans/loans.schemas";
import { loansService } from "@/features/loans/server/loans.service";
import { membersService } from "@/features/members/server/members.service";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

export const GET = apiHandler(
  { roles: STAFF_ROLES, params: z.object({ id: idField() }), query: memberLoansQuery },
  async ({ params: { id }, query }) => {
    await membersService.assertMemberExists(id);
    return loansService.listForMember(id, query);
  },
);
