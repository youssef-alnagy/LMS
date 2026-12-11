import { STAFF_ROLES } from "@/enums";
import { listFinesQuery } from "@/features/fines/fines.schemas";
import { finesService } from "@/features/fines/server/fines.service";
import { apiHandler } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: STAFF_ROLES, query: listFinesQuery }, async ({ query }) => finesService.list(query));
