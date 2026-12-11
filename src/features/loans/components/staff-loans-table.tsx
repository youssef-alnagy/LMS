"use client";

import { CornerDownLeft, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { FeatureTable } from "@/components/table/feature-table";
import { LoanStatus } from "@/enums";
import { loansApi } from "../client/loans.api";
import { useLoanActions } from "../hooks/use-loan-actions";
import type { LoanDto } from "../loans.types";
import { useLoanColumns } from "./loan-columns";

/** Staff loans list (FR-21…25): search, status filter, return and renew from the row menu. */
export function StaffLoansTable() {
  const t = useTranslations("loans");
  const tStatus = useTranslations("status.loan");
  const tTable = useTranslations("table");
  const { renew, returnLoan, renewConfirmOptions, returnConfirmOptions } = useLoanActions();
  const columns = useLoanColumns(
    ["loanNumber", "book", "member", "issueDate", "dueDate", "status", "renewals"],
    ["loanNumber", "issueDate", "dueDate"],
  );

  return (
    <FeatureTable<LoanDto>
      endpoint={loansApi.list}
      rowKey={(loan) => loan.id}
      defaultSortBy="issueDate"
      defaultSortOrder="DESC"
      searchPlaceholder={t("searchPlaceholder")}
      emptyTitle={t("emptyTitle")}
      emptyDescription={t("emptyDescription")}
      filters={[
        {
          key: "status",
          label: t("filters.status"),
          options: Object.values(LoanStatus).map((status) => ({
            value: status,
            label: tStatus(status),
          })),
        },
        { key: "dueBefore", label: tTable("dueBefore"), type: "date" },
      ]}
      columns={columns}
      rowActions={(loan) => [
        {
          label: t("return"),
          icon: <CornerDownLeft aria-hidden="true" className="size-4" />,
          hidden: loan.status === LoanStatus.RETURNED,
          confirm: returnConfirmOptions(loan),
          onClick: async () => {
            await returnLoan(loan);
          },
        },
        {
          label: t("renew"),
          icon: <RefreshCw aria-hidden="true" className="size-4" />,
          hidden: loan.status === LoanStatus.RETURNED,
          confirm: renewConfirmOptions(loan),
          onClick: async () => {
            await renew(loan);
          },
        },
      ]}
    />
  );
}
