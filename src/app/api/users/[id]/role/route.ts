import { z } from "zod";
import { UserRole } from "@/enums";
import { staffService } from "@/features/users/server/staff.service";
import { changeRoleSchema } from "@/features/users/staff.schemas";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

const params = z.object({ id: idField() });

export const PATCH = apiHandler(
  { roles: [UserRole.ADMIN], params, body: changeRoleSchema },
  async ({ params: { id }, body, user }) => staffService.changeRole(user.id, id, body),
);
