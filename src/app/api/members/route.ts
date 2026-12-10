import { STAFF_ROLES } from "@/enums";
import { createMemberSchema, listMembersQuery } from "@/features/members/members.schemas";
import { membersService } from "@/features/members/server/members.service";
import { apiHandler, created } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: STAFF_ROLES, query: listMembersQuery }, async ({ query }) =>
  membersService.list(query),
);

export const POST = apiHandler({ roles: STAFF_ROLES, body: createMemberSchema }, async ({ body }) =>
  created(await membersService.create(body)),
);
