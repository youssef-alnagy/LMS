import { z } from "zod";
import { STAFF_ROLES } from "@/enums";
import { loansService } from "@/features/loans/server/loans.service";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

export const POST = apiHandler(
  { roles: STAFF_ROLES, params: z.object({ id: idField() }) },
  async ({ params: { id }, user }) => loansService.returnLoan(id, user.id),
);
