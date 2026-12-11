import { STAFF_ROLES } from "@/enums";
import { dashboardService } from "@/features/dashboard/server/dashboard.service";
import { apiHandler } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: STAFF_ROLES }, async ({ user }) => dashboardService.staff(user.role));
