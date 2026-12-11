import { endpoint } from "@/lib/api-client";
import { API_BASE_URL } from "@/lib/api-client/requester";
import type { MostBorrowedQuery, ReportRangeQuery, ReportType } from "../reports.schemas";
import type { FinesCollectedReport, LoansReport, MostBorrowedReport, NewMembersReport } from "../reports.types";

export const reportsApi = {
  mostBorrowed: endpoint<{ query: MostBorrowedQuery; response: MostBorrowedReport }>("GET", "/reports/most-borrowed"),
  loans: endpoint<{ query: ReportRangeQuery; response: LoansReport }>("GET", "/reports/loans"),
  finesCollected: endpoint<{ query: ReportRangeQuery; response: FinesCollectedReport }>(
    "GET",
    "/reports/fines-collected",
  ),
  newMembers: endpoint<{ query: ReportRangeQuery; response: NewMembersReport }>("GET", "/reports/new-members"),
};

/** Href for the Excel download (a plain GET link; the session cookie authorises it). */
export function reportExportHref(type: ReportType, range: { from: string; to: string }, locale: string): string {
  const query = new URLSearchParams({ format: "xlsx", from: range.from, to: range.to, locale });
  return `${API_BASE_URL}/reports/${type}/export?${query.toString()}`;
}
