import { z } from "zod";
import { UserRole } from "@/enums";
import { waiveFineSchema } from "@/features/fines/fines.schemas";
import { finesService } from "@/features/fines/server/fines.service";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

// FR-35: Admin only (a Librarian cannot waive), reason required.
export const POST = apiHandler(
  { roles: [UserRole.ADMIN], params: z.object({ id: idField() }), body: waiveFineSchema },
  async ({ params: { id }, body, user }) => finesService.waive(id, user.id, body.reason),
);
