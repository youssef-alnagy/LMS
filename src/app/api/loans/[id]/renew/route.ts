import { z } from "zod";
import { loansService } from "@/features/loans/server/loans.service";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

// Staff, or the owning Member (the service answers 404 for another member's loan).
export const POST = apiHandler({ params: z.object({ id: idField() }) }, async ({ params: { id }, user }) =>
  loansService.renew(id, user),
);
