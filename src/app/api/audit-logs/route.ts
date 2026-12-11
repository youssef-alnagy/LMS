import { UserRole } from "@/enums";
import { listAuditLogsQuery } from "@/features/audit-log/audit-log.schemas";
import { auditLogService } from "@/features/audit-log/server/audit-log.service";
import { apiHandler } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: [UserRole.ADMIN], query: listAuditLogsQuery }, async ({ query }) =>
  auditLogService.list(query),
);
