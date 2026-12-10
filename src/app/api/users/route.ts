import { UserRole } from "@/enums";
import { staffService } from "@/features/users/server/staff.service";
import { createStaffSchema, listUsersQuery } from "@/features/users/staff.schemas";
import { apiHandler, created } from "@/lib/http/api-handler";

const ADMIN_ONLY = [UserRole.ADMIN] as const;

export const GET = apiHandler({ roles: ADMIN_ONLY, query: listUsersQuery }, async ({ query }) =>
  staffService.list(query),
);

export const POST = apiHandler({ roles: ADMIN_ONLY, body: createStaffSchema }, async ({ body }) =>
  created(await staffService.create(body)),
);
