"use client";

import { useTranslations } from "next-intl";
import { DateTimeText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import { FeatureTable } from "@/components/table/feature-table";
import { Badge } from "@/components/ui/badge";
import { AuditAction, UserRole } from "@/enums";
import { usersApi } from "@/features/users/client/users.api";
import { useApiQuery } from "@/lib/api-client";
import { dateField } from "@/lib/validation/fields";
import { auditLogApi } from "../client/audit-log.api";
import type { AuditLogDto } from "../audit-log.types";
import { AuditDetails } from "./audit-details";

const isDate = (value: string) => dateField().safeParse(value).success;

/** Staff accounts (the only people who can appear as an actor), as `{ id, name }` options. */
function useActorOptions() {
  const query = { limit: 100, sortBy: "fullName" as const };
  const librarians = useApiQuery(usersApi.list, { query: { ...query, role: UserRole.LIBRARIAN } });
  const admins = useApiQuery(usersApi.list, { query: { ...query, role: UserRole.ADMIN } });
  return [...(admins.data?.data ?? []), ...(librarians.data?.data ?? [])]
    .map((user) => ({ value: String(user.id), label: user.fullName }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Admin audit trail (FR-42): newest first, filter by action, actor and date range. */
export function AuditLogTable() {
  const t = useTranslations("auditLog");
  const tActions = useTranslations("auditLog.actions");
  const tEntities = useTranslations("auditLog.entityTypes");
  const tRoles = useTranslations("roles");
  const actors = useActorOptions();

  return (
    <FeatureTable<AuditLogDto>
      endpoint={auditLogApi.list}
      rowKey={(log) => log.id}
      searchable={false}
      emptyTitle={t("emptyTitle")}
      emptyDescription={t("emptyDescription")}
      filters={[
        {
          key: "action",
          label: t("filters.action"),
          options: Object.values(AuditAction).map((action) => ({ value: action, label: tActions(action) })),
        },
        { key: "actorId", label: t("filters.actor"), type: "combobox", options: actors, isValid: (value) => /^\d+$/.test(value) },
        { key: "from", label: t("filters.from"), type: "date", maxKey: "to", isValid: isDate },
        { key: "to", label: t("filters.to"), type: "date", minKey: "from", isValid: isDate },
      ]}
      columns={[
        {
          key: "createdAt",
          header: t("columns.time"),
          cell: (log) => <DateTimeText value={log.createdAt} className="whitespace-nowrap" />,
        },
        {
          key: "actor",
          header: t("columns.actor"),
          cell: (log) => (
            <div className="min-w-0">
              <p className="font-medium">{log.actor.fullName}</p>
              <p className="text-muted-foreground text-xs">{tRoles(log.actor.role)}</p>
            </div>
          ),
        },
        {
          key: "action",
          header: t("columns.action"),
          cell: (log) => <Badge variant="primary">{tActions(log.action)}</Badge>,
        },
        {
          key: "target",
          header: t("columns.target"),
          cell: (log) => (
            <span className="whitespace-nowrap">
              {tEntities(log.entityType)}
              {log.entityId !== null ? (
                <>
                  {" "}
                  <IdText value={log.entityId} prefix="#" />
                </>
              ) : null}
            </span>
          ),
        },
        { key: "details", header: t("columns.details"), cell: (log) => <AuditDetails log={log} /> },
      ]}
    />
  );
}
