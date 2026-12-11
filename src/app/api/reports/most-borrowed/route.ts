import { UserRole } from "@/enums";
import { mostBorrowedQuery } from "@/features/reports/reports.schemas";
import { reportsService } from "@/features/reports/server/reports.service";
import { apiHandler } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: [UserRole.ADMIN], query: mostBorrowedQuery }, async ({ query }) =>
  reportsService.mostBorrowed({ from: query.from, to: query.to }, query.limit),
);
