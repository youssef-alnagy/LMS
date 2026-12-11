import { STAFF_ROLES, UserRole } from "@/enums";
import { updatePolicySchema } from "@/features/policies/policies.schemas";
import { policiesService } from "@/features/policies/server/policies.service";
import { apiHandler } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: STAFF_ROLES }, async () => policiesService.getDto());

export const PUT = apiHandler({ roles: [UserRole.ADMIN], body: updatePolicySchema }, async ({ body, user }) =>
  policiesService.update(user.id, body),
);
