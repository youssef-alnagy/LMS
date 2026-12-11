import { UserRole } from "@/enums";
import { reportRangeQuery } from "@/features/reports/reports.schemas";
import { reportsService } from "@/features/reports/server/reports.service";
import { apiHandler } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: [UserRole.ADMIN], query: reportRangeQuery }, async ({ query }) =>
  reportsService.finesCollected(query),
);
