"use client";

import { useTranslations } from "next-intl";
import { AuditLogTable } from "@/features/audit-log/components/audit-log-table";
import { auditLogApi } from "@/features/audit-log/client/audit-log.api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AuditAction } from "@/enums";
import { useApiQuery } from "@/lib/api-client";

function CountCard({ label, value }: { label: string; value: number | undefined }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <p className="text-muted-foreground text-sm">{label}</p>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tabular-nums">{value ?? "—"}</p>
      </CardContent>
    </Card>
  );
}

/** Operations recorded in the audit log for one staff account: counts plus the filtered history. */
export function StaffActivity({ userId }: { userId: number }) {
  const t = useTranslations("staffAccounts.details");
  const issued = useApiQuery(auditLogApi.list, { query: { actorId: userId, action: AuditAction.LOAN_ISSUED, limit: 1 } });
  const returned = useApiQuery(auditLogApi.list, { query: { actorId: userId, action: AuditAction.LOAN_RETURNED, limit: 1 } });
  const all = useApiQuery(auditLogApi.list, { query: { actorId: userId, limit: 1 } });

  return (
    <section className="space-y-4" aria-labelledby="staff-activity-title">
      <div className="space-y-1">
        <h2 id="staff-activity-title" className="text-lg font-semibold">
          {t("activityTitle")}
        </h2>
        <p className="text-muted-foreground text-sm">{t("activityHint")}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <CountCard label={t("summary.total")} value={all.data?.total} />
        <CountCard label={t("summary.loansIssued")} value={issued.data?.total} />
        <CountCard label={t("summary.loansReturned")} value={returned.data?.total} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="sr-only">{t("activityTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <AuditLogTable actorId={userId} />
        </CardContent>
      </Card>
    </section>
  );
}
