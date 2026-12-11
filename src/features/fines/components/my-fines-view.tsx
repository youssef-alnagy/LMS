"use client";

import { Receipt } from "lucide-react";
import { useTranslations } from "next-intl";
import { MoneyText } from "@/components/shared/money-text";
import { FeatureTable } from "@/components/table/feature-table";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { FineStatus } from "@/enums";
import { useApiQuery } from "@/lib/api-client";
import { toMoney } from "@/lib/money";
import { finesApi } from "../client/fines.api";
import type { FineDto } from "../fines.types";
import { useFineColumns } from "./fine-columns";

function UnpaidSummary() {
  const t = useTranslations("fines.my");
  // limit=1: only the aggregate `unpaidTotal` is needed; the table below loads the rows.
  const summary = useApiQuery(finesApi.mine, { query: { limit: 1 } });
  const total = summary.data?.unpaidTotal;
  const hasUnpaid = total !== undefined && toMoney(total).gt(0);

  return (
    <div className="space-y-3">
      <Card>
        <CardContent className="flex items-center gap-4 p-6">
          <span
            aria-hidden="true"
            className="bg-primary-soft text-primary-soft-foreground flex size-12 shrink-0 items-center justify-center rounded-full"
          >
            <Receipt className="size-6" />
          </span>
          <div className="min-w-0">
            <p className="text-muted-foreground text-sm">{t("unpaidTotal")}</p>
            {total === undefined ? (
              <Skeleton className="mt-1 h-8 w-32" />
            ) : (
              <p className="text-2xl font-semibold" data-testid="unpaid-total">
                <MoneyText amount={total} />
              </p>
            )}
          </div>
        </CardContent>
      </Card>
      {total !== undefined ? (
        hasUnpaid ? (
          <Alert variant="warning">
            <p>{t("unpaidWarning")}</p>
            <p>{t("payAtDesk")}</p>
          </Alert>
        ) : (
          <Alert variant="success">{t("noUnpaid")}</Alert>
        )
      ) : null}
    </div>
  );
}

/** A member's own fines (FR-34): unpaid total with the borrowing warning (BR-07) and the fine list. No actions: payment is at the desk. */
export function MyFinesView() {
  const t = useTranslations("fines");
  const tStatus = useTranslations("status.fine");
  const columns = useFineColumns(["book", "amount", "reason", "status", "createdAt", "paidAt"]);

  return (
    <div className="space-y-6">
      <UnpaidSummary />
      <FeatureTable<FineDto>
        endpoint={finesApi.mine}
        rowKey={(fine) => fine.id}
        searchable={false}
        columns={columns}
        emptyTitle={t("my.emptyTitle")}
        emptyDescription={t("my.emptyDescription")}
        filters={[
          {
            key: "status",
            label: t("filters.status"),
            options: Object.values(FineStatus).map((status) => ({
              value: status,
              label: tStatus(status),
            })),
          },
        ]}
      />
    </div>
  );
}
