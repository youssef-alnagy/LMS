import { UserRole } from "@/enums";
import { dashboardService } from "@/features/dashboard/server/dashboard.service";
import { apiHandler } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: [UserRole.MEMBER] }, async ({ user }) => dashboardService.member(user.id));
