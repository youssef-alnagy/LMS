import { z } from "zod";
import { loansService } from "@/features/loans/server/loans.service";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

// Any signed-in user: staff see every loan, a member only their own (404 otherwise).
export const GET = apiHandler({ params: z.object({ id: idField() }) }, async ({ params: { id }, user }) =>
  loansService.getById(id, user),
);
