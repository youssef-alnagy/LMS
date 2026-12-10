import { STAFF_ROLES } from "@/enums";
import { memberLookupQuery } from "@/features/members/members.schemas";
import { membersService } from "@/features/members/server/members.service";
import { apiHandler } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: STAFF_ROLES, query: memberLookupQuery }, async ({ query }) =>
  membersService.lookup(query),
);
