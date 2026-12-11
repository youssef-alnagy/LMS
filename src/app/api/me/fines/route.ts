import { UserRole } from "@/enums";
import { myFinesQuery } from "@/features/fines/fines.schemas";
import { finesService } from "@/features/fines/server/fines.service";
import { apiHandler } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: [UserRole.MEMBER], query: myFinesQuery }, async ({ query, user }) =>
  finesService.listMine(user.id, query),
);
