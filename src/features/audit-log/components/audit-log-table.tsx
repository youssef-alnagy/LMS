"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { CONTROL_CLASS } from "@/components/forms/fields/field-styles";
import { DateTimeText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import { FeatureTable } from "@/components/table/feature-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AuditAction, UserRole } from "@/enums";
import { usersApi } from "@/features/users/client/users.api";
import { useApiQuery } from "@/lib/api-client";
import { dateField } from "@/lib/validation/fields";
import { auditLogApi } from "../client/audit-log.api";
import type { AuditLogDto } from "../audit-log.types";
import { AuditDetails } from "./audit-details";

const FILTER_KEYS = ["actorId", "from", "to"] as const;
type FilterKey = (typeof FILTER_KEYS)[number];

const isDate = (value: string | null): value is string => value !== null && dateField().safeParse(value).success;

/** Staff accounts (the only people who can appear as an actor), as `{ id, name }` options. */
function useActorOptions() {
  const query = { limit: 100, sortBy: "fullName" as const };
  const librarians = useApiQuery(usersApi.list, { query: { ...query, role: UserRole.LIBRARIAN } });
  const admins = useApiQuery(usersApi.list, { query: { ...query, role: UserRole.ADMIN } });
  return [...(admins.data?.data ?? []), ...(librarians.data?.data ?? [])]
    .map((user) => ({ value: String(user.id), label: user.fullName }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * Actor and date-range filters. They live in the URL (like the table's own action filter, search and
 * page) so a filtered view can be shared; changing one returns to page 1.
 */
function ExtraFilters({ values }: { values: Record<FilterKey, string> }) {
  const t = useTranslations("auditLog.filters");
  const tc = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const actors = useActorOptions();
  const id = useId();

  function set(key: FilterKey, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    params.delete("page");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }
  function clear() {
    const params = new URLSearchParams(searchParams.toString());
    for (const key of FILTER_KEYS) params.delete(key);
    params.delete("page");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const compact = "h-10 w-auto min-w-0";
  return (
    <>
      <label className="flex items-center gap-2 text-sm" htmlFor={`${id}-actor`}>
        <span className="text-muted-foreground">{t("actor")}</span>
        <select
          id={`${id}-actor`}
          value={values.actorId}
          onChange={(event) => set("actorId", event.target.value)}
          className={`${CONTROL_CLASS} ${compact}`}
        >
          <option value="">{tc("all")}</option>
          {actors.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm" htmlFor={`${id}-from`}>
        <span className="text-muted-foreground">{t("from")}</span>
        <input
          id={`${id}-from`}
          type="date"
          value={values.from}
          max={values.to || undefined}
          onChange={(event) => set("from", event.target.value)}
          className={`${CONTROL_CLASS} ${compact} text-start`}
        />
      </label>
      <label className="flex items-center gap-2 text-sm" htmlFor={`${id}-to`}>
        <span className="text-muted-foreground">{t("to")}</span>
        <input
          id={`${id}-to`}
          type="date"
          value={values.to}
          min={values.from || undefined}
          onChange={(event) => set("to", event.target.value)}
          className={`${CONTROL_CLASS} ${compact} text-start`}
        />
      </label>
      {FILTER_KEYS.some((key) => values[key]) ? (
        <Button variant="ghost" size="sm" onClick={clear}>
          {t("clear")}
        </Button>
      ) : null}
    </>
  );
}

/** Admin audit trail (FR-42): newest first, filter by action, actor and date range. */
export function AuditLogTable() {
  const t = useTranslations("auditLog");
  const tActions = useTranslations("auditLog.actions");
  const tEntities = useTranslations("auditLog.entityTypes");
  const tRoles = useTranslations("roles");
  const searchParams = useSearchParams();

  const actorId = searchParams.get("actorId");
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const values = {
    actorId: actorId && /^\d+$/.test(actorId) ? actorId : "",
    from: isDate(from) ? from : "",
    to: isDate(to) ? to : "",
  };
  // An inverted range is not sent (the API would answer 400); the inputs' min/max prevent it anyway.
  const range = values.from && values.to && values.from > values.to ? { from: "", to: "" } : values;

  return (
    <FeatureTable<AuditLogDto>
      endpoint={auditLogApi.list}
      rowKey={(log) => log.id}
      searchable={false}
      query={{
        actorId: values.actorId || undefined,
        from: range.from || undefined,
        to: range.to || undefined,
      }}
      emptyTitle={t("emptyTitle")}
      emptyDescription={t("emptyDescription")}
      filters={[
        {
          key: "action",
          label: t("filters.action"),
          options: Object.values(AuditAction).map((action) => ({ value: action, label: tActions(action) })),
        },
      ]}
      toolbar={<ExtraFilters values={values} />}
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
