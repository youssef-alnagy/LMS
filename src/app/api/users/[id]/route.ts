import { z } from "zod";
import { UserRole } from "@/enums";
import { staffService } from "@/features/users/server/staff.service";
import { updateStaffSchema } from "@/features/users/staff.schemas";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

const params = z.object({ id: idField() });

/** Any account, whatever its role (members have their own staff endpoint; this is for Users & Roles). */
export const GET = apiHandler({ roles: [UserRole.ADMIN], params }, async ({ params: { id } }) => staffService.get(id));

/** Profile fields of a Librarian/Admin account (members are edited via /api/members/:id). */
export const PATCH = apiHandler(
  { roles: [UserRole.ADMIN], params, body: updateStaffSchema },
  async ({ params: { id }, body }) => staffService.update(id, body),
);
