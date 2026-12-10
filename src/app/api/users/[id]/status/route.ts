import { z } from "zod";
import { UserRole } from "@/enums";
import { staffService } from "@/features/users/server/staff.service";
import { staffStatusSchema } from "@/features/users/staff.schemas";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

const params = z.object({ id: idField() });

export const PATCH = apiHandler(
  { roles: [UserRole.ADMIN], params, body: staffStatusSchema },
  async ({ params: { id }, body, user }) => staffService.setStatus(user.id, id, body),
);
