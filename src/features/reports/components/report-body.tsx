"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useDisplayFormatters } from "@/features/loans/hooks/use-display-formatters";
import type { ReportResult } from "../reports.types";
import {
  useFineReportColumns,
  useLoanReportColumns,
  useMemberReportColumns,
  useMostBorrowedColumns,
} from "./report-columns";
import { ReportTable } from "./report-table";

export interface ReportBodyProps {
  type: ReportResult["type"];
  result?: ReportResult;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  variant?: "screen" | "print";
}

function useSummary(result: ReportResult | undefined): string | null {
  const t = useTranslations("reports.summary");
  const display = useDisplayFormatters();
  if (!result) return null;
  switch (result.type) {
    case "most-borrowed":
      return t("most-borrowed", { count: result.report.rows.length });
    case "loans":
      return t("loans", { active: result.report.totals.active, overdue: result.report.totals.overdue });
    case "fines-collected":
      return t("fines-collected", { count: result.report.rows.length, amount: display.money(result.report.total) });
    case "new-members":
      return t("new-members", { count: result.report.count });
  }
}

/** Summary line + the table(s) of one report: shared by the Reports page and the print page. */
export function ReportBody({ type, result, loading = false, error, onRetry, variant = "screen" }: ReportBodyProps) {
  const t = useTranslations("reports");
  const mostBorrowed = useMostBorrowedColumns();
  const loans = useLoanReportColumns();
  const fines = useFineReportColumns();
  const members = useMemberReportColumns();
  const summary = useSummary(result);
  const state = {
    loading,
    error: error ?? undefined,
    onRetry,
    variant,
    caption: t(`titles.${type}`),
    emptyTitle: t("empty.title"),
    emptyDescription: t("empty.description"),
  } as const;

  let tables: ReactNode;
  if (type === "most-borrowed") {
    tables = (
      <ReportTable
        {...state}
        data={result?.type === "most-borrowed" ? result.report.rows : []}
        columns={mostBorrowed}
        rowKey={(row) => row.bookId}
      />
    );
  } else if (type === "loans") {
    const report = result?.type === "loans" ? result.report : undefined;
    const hasRows = report !== undefined && report.totals.active + report.totals.overdue > 0;
    tables = hasRows ? (
      <div className="space-y-6">
        {report.overdue.length > 0 ? (
          <ReportTable
            {...state}
            heading={`${t("sections.overdue")} (${report.totals.overdue})`}
            data={report.overdue}
            columns={loans}
            rowKey={(row) => row.id}
          />
        ) : null}
        {report.active.length > 0 ? (
          <ReportTable
            {...state}
            heading={`${t("sections.active")} (${report.totals.active})`}
            data={report.active}
            columns={loans}
            rowKey={(row) => row.id}
          />
        ) : null}
      </div>
    ) : (
      <ReportTable {...state} data={[]} columns={loans} rowKey={(row) => row.id} />
    );
  } else if (type === "fines-collected") {
    tables = (
      <ReportTable
        {...state}
        data={result?.type === "fines-collected" ? result.report.rows : []}
        columns={fines}
        rowKey={(row) => row.id}
      />
    );
  } else {
    tables = (
      <ReportTable
        {...state}
        data={result?.type === "new-members" ? result.report.rows : []}
        columns={members}
        rowKey={(row) => row.id}
      />
    );
  }

  return (
    <div className="space-y-4">
      {summary ? (
        <p className="text-sm font-medium text-foreground" data-testid="report-summary">
          {summary}
        </p>
      ) : null}
      {tables}
    </div>
  );
}
