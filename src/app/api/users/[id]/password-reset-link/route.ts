import { z } from "zod";
import { STAFF_ROLES } from "@/enums";
import { authService } from "@/features/auth/server/auth.service";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

const params = z.object({ id: idField() });

/** FR-04 without e-mail (D-48): staff create a one-time reset link to hand to the account holder. */
export const POST = apiHandler({ roles: STAFF_ROLES, params }, async ({ params: { id }, user }) =>
  authService.createResetLink(user, id),
);
