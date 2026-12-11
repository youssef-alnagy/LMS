"use client";

import { Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import { useDisplayFormatters } from "@/features/loans/hooks/use-display-formatters";
import { useApiMutation } from "@/lib/api-client";
import { maintenanceApi } from "../client/maintenance.api";
import type { MaintenanceResult } from "../maintenance.types";

const COUNT_KEYS = ["overdueMarked", "overdueNotified", "dueRemindersSent", "holdsExpired"] as const;

function ResultSummary({ result }: { result: MaintenanceResult }) {
  const t = useTranslations("maintenance");
  const display = useDisplayFormatters();
  if (!result.ran) return <Alert variant="warning">{t("notRan")}</Alert>;
  return (
    <section aria-label={t("resultTitle")} className="space-y-3">
      <Alert variant="success" title={t("resultTitle")}>
        {t("finishedAt", { time: display.dateTime(result.finishedAt) })}
      </Alert>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {COUNT_KEYS.map((key) => (
          <div key={key} className="border-border bg-surface-muted rounded-md border p-3">
            <dt className="text-muted-foreground text-sm">{t(`counts.${key}`)}</dt>
            <dd className="text-xl font-semibold tabular-nums">{result[key]}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * Admin-only "Run maintenance now" (API_DESIGN §15): confirms, runs the overdue / reminder / hold-expiry
 * jobs once and shows what each did. `ran: false` means another process holds the advisory lock.
 */
export function RunMaintenanceCard() {
  const t = useTranslations("maintenance");
  const tc = useTranslations("common");
  const confirm = useConfirm();
  const run = useApiMutation(maintenanceApi.run);

  async function start() {
    const ok = await confirm({
      title: t("confirmTitle"),
      description: t("confirmDescription"),
      confirmLabel: t("confirm"),
    });
    if (!ok) return;
    try {
      await run.mutateAsync({});
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tc("somethingWentWrong"));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button
          loading={run.isPending}
          leftIcon={<Play className="size-4" aria-hidden />}
          onClick={() => void start()}
        >
          {t("run")}
        </Button>
        {run.data ? <ResultSummary result={run.data} /> : null}
      </CardContent>
    </Card>
  );
}
