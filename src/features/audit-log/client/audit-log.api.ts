import { endpoint } from "@/lib/api-client";
import type { PaginatedResponse } from "@/types/api";
import type { ListAuditLogsQuery } from "../audit-log.schemas";
import type { AuditLogDto } from "../audit-log.types";

export const auditLogApi = {
  list: endpoint<{ query: ListAuditLogsQuery; response: PaginatedResponse<AuditLogDto> }>("GET", "/audit-logs"),
};
