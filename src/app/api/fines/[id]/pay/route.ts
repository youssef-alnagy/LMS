import { z } from "zod";
import { STAFF_ROLES } from "@/enums";
import { finesService } from "@/features/fines/server/fines.service";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

// FR-33: staff collect the full cash amount.
export const POST = apiHandler(
  { roles: STAFF_ROLES, params: z.object({ id: idField() }) },
  async ({ params: { id }, user }) => finesService.pay(id, user.id),
);
