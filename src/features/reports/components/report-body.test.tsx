import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/components/forms/test-utils";
import { fine } from "@/features/fines/test-fixtures";
import { loan } from "@/features/loans/test-fixtures";
import type { ReportResult } from "../reports.types";
import { ReportBody } from "./report-body";

const range = { from: "2026-12-01", to: "2026-12-31" };

describe("ReportBody (print variant)", () => {
  it("renders plain tables with Latin-digit identifiers and no links or row actions", () => {
    const result: ReportResult = {
      type: "loans",
      report: {
        ...range,
        active: [loan({ id: 101 })],
        overdue: [loan({ id: 102, status: "OVERDUE", isOverdue: true })],
        totals: { active: 1, overdue: 1 },
      },
    };
    renderWithIntl(<ReportBody type="loans" result={result} variant="print" />);
    expect(screen.getAllByRole("table")).toHaveLength(2);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    const overdue = screen.getByRole("heading", { name: "Overdue (1)" }).closest("section")!;
    expect(within(overdue).getByText("102")).toBeInTheDocument();
    expect(within(overdue).getByText("9780306406157")).toHaveAttribute("dir", "ltr");
    expect(screen.getByTestId("report-summary")).toHaveTextContent("1 on loan, 1 overdue");
  });

  it("shows the money total in the summary and a plain message when there are no rows", () => {
    const withRows: ReportResult = {
      type: "fines-collected",
      report: { ...range, rows: [fine({ status: "PAID", paidAt: "2026-12-05T10:00:00.000Z" })], total: "12.00" },
    };
    const { unmount } = renderWithIntl(<ReportBody type="fines-collected" result={withRows} variant="print" />);
    expect(screen.getByTestId("report-summary")).toHaveTextContent("total 12.00 EGP");
    expect(screen.getByText("12.00 EGP")).toBeInTheDocument();
    unmount();

    const empty: ReportResult = { type: "new-members", report: { ...range, rows: [], count: 0 } };
    renderWithIntl(<ReportBody type="new-members" result={empty} variant="print" />);
    expect(screen.getByText("No results for this period")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
