"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { FeatureTable } from "@/components/table/feature-table";
import { loansApi } from "../client/loans.api";
import type { LoanDto } from "../loans.types";
import { useLoanColumns } from "./loan-columns";
import type { Endpoint } from "@/lib/api-client";
import type { PaginatedResponse } from "@/types/api";
import type { MemberLoansQuery } from "../loans.schemas";

/** FeatureTable has no path params, so bind the member id into a concrete endpoint. */
function memberLoansEndpoint(memberId: number) {
  return { ...loansApi.memberLoans, url: `/members/${memberId}/loans` } as Endpoint<{
    query: MemberLoansQuery;
    response: PaginatedResponse<LoanDto>;
  }>;
}

/** Read-only loan list inside the staff member profile (current or history). */
export function MemberLoansTable({
  memberId,
  scope,
}: {
  memberId: number;
  scope: "current" | "history";
}) {
  const t = useTranslations("loans.member");
  const tTable = useTranslations("table");
  const endpoint = useMemo(() => memberLoansEndpoint(memberId), [memberId]);
  const columns = useLoanColumns(
    scope === "current"
      ? ["loanNumber", "book", "issueDate", "dueDate", "status", "renewals"]
      : ["loanNumber", "book", "issueDate", "returnDate", "status", "renewals"],
  );
  return (
    <FeatureTable<LoanDto>
      endpoint={endpoint}
      rowKey={(loan) => loan.id}
      query={{ scope }}
      searchPlaceholder={tTable("searchByBook")}
      syncWithUrl={false}
      defaultPageSize={10}
      emptyTitle={scope === "current" ? t("emptyCurrent") : t("emptyHistory")}
      emptyDescription={
        scope === "current" ? t("emptyCurrentDescription") : t("emptyHistoryDescription")
      }
      columns={columns}
    />
  );
}
