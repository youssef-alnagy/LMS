"use client";

import { useApiQuery } from "@/lib/api-client";
import { reportsApi } from "../client/reports.api";
import type { ReportType } from "../reports.schemas";
import type { ReportResult } from "../reports.types";

export interface ReportRange {
  from: string;
  to: string;
}

/**
 * Loads the selected report for a (valid) range. Only the active report's request is enabled, so
 * switching tabs fetches that report and the others stay idle. `range` is null while the form is invalid.
 */
export function useReport(type: ReportType, range: ReportRange | null) {
  const enabled = (candidate: ReportType) => range !== null && type === candidate;
  const query = range ?? { from: "", to: "" };
  const mostBorrowed = useApiQuery(reportsApi.mostBorrowed, { query }, { enabled: enabled("most-borrowed") });
  const loans = useApiQuery(reportsApi.loans, { query }, { enabled: enabled("loans") });
  const fines = useApiQuery(reportsApi.finesCollected, { query }, { enabled: enabled("fines-collected") });
  const members = useApiQuery(reportsApi.newMembers, { query }, { enabled: enabled("new-members") });

  const active = { "most-borrowed": mostBorrowed, loans, "fines-collected": fines, "new-members": members }[type];
  let result: ReportResult | undefined;
  if (range !== null && active.data) {
    // The map above is keyed by `type`, so the data always matches the tag.
    result = { type, report: active.data } as ReportResult;
  }
  return {
    result,
    isLoading: range !== null && (active.isLoading || active.isFetching) && !result,
    isFetching: active.isFetching,
    error: active.error ?? undefined,
    refetch: () => void active.refetch(),
  };
}
