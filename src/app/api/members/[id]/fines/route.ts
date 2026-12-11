import { z } from "zod";
import { STAFF_ROLES } from "@/enums";
import { myFinesQuery } from "@/features/fines/fines.schemas";
import { finesService } from "@/features/fines/server/fines.service";
import { membersService } from "@/features/members/server/members.service";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

export const GET = apiHandler(
  { roles: STAFF_ROLES, params: z.object({ id: idField() }), query: myFinesQuery },
  async ({ params: { id }, query }) => {
    await membersService.assertMemberExists(id);
    return finesService.listForMember(id, query);
  },
);
