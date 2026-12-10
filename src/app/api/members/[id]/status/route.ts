import { z } from "zod";
import { STAFF_ROLES } from "@/enums";
import { memberStatusSchema } from "@/features/members/members.schemas";
import { membersService } from "@/features/members/server/members.service";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

const params = z.object({ id: idField() });

export const POST = apiHandler(
  { roles: STAFF_ROLES, params, body: memberStatusSchema },
  async ({ params: { id }, body }) => membersService.setStatus(id, body),
);
