"use client";

import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { FeatureTable } from "@/components/table/feature-table";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LoanStatus } from "@/enums";
import { loansApi } from "../client/loans.api";
import { useLoanActions } from "../hooks/use-loan-actions";
import type { LoanDto } from "../loans.types";
import { useLoanColumns } from "./loan-columns";

function MyLoansList({ scope }: { scope: "current" | "history" }) {
  const t = useTranslations("loans");
  const tTable = useTranslations("table");
  const { confirmAndRenew, pending } = useLoanActions();
  const columns = useLoanColumns(
    scope === "current"
      ? ["book", "issueDate", "dueDate", "status", "renewals"]
      : ["book", "issueDate", "returnDate", "status", "renewals"],
  );
  const actionColumn =
    scope === "current"
      ? [
          {
            key: "actions",
            header: <span className="sr-only">{t("renew")}</span>,
            align: "end" as const,
            cell: (loan: LoanDto) =>
              loan.status === LoanStatus.RETURNED ? null : (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  leftIcon={<RefreshCw aria-hidden="true" className="size-4" />}
                  onClick={() => void confirmAndRenew(loan)}
                >
                  {t("renew")}
                </Button>
              ),
          },
        ]
      : [];

  return (
    <FeatureTable<LoanDto>
      endpoint={loansApi.myLoans}
      rowKey={(loan) => loan.id}
      query={{ scope }}
      searchPlaceholder={tTable("searchByBook")}
      syncWithUrl={false}
      columns={[...columns, ...actionColumn]}
      emptyTitle={scope === "current" ? t("my.emptyCurrentTitle") : t("my.emptyHistoryTitle")}
      emptyDescription={
        scope === "current" ? t("my.emptyCurrentDescription") : t("my.emptyHistoryDescription")
      }
    />
  );
}

/** A member's own loans (FR-25): current loans with a confirmed Renew button, and the history. */
export function MyLoansView() {
  const t = useTranslations("loans.my");
  return (
    <Tabs defaultValue="current" className="space-y-4">
      <div className="max-w-full overflow-x-auto">
        <TabsList aria-label={t("tabsLabel")}>
          <TabsTrigger value="current">{t("current")}</TabsTrigger>
          <TabsTrigger value="history">{t("history")}</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="current">
        <MyLoansList scope="current" />
      </TabsContent>
      <TabsContent value="history">
        <MyLoansList scope="history" />
      </TabsContent>
    </Tabs>
  );
}
