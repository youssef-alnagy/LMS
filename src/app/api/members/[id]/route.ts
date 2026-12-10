import { z } from "zod";
import { STAFF_ROLES } from "@/enums";
import { updateMemberSchema } from "@/features/members/members.schemas";
import { membersService } from "@/features/members/server/members.service";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

const params = z.object({ id: idField() });

export const GET = apiHandler({ roles: STAFF_ROLES, params }, async ({ params: { id } }) => membersService.getById(id));

export const PATCH = apiHandler(
  { roles: STAFF_ROLES, params, body: updateMemberSchema },
  async ({ params: { id }, body }) => membersService.update(id, body),
);
