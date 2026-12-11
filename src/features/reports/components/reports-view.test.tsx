import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { fine } from "@/features/fines/test-fixtures";
import { callsTo, json, loan, stubFetch, withQueryClient } from "@/features/loans/test-fixtures";
import { ReportsView } from "./reports-view";

const range = { from: "2026-12-01", to: "2026-12-11" };

function routes() {
  return stubFetch(
    (url) =>
      url.pathname === "/api/reports/most-borrowed"
        ? json({ ...range, rows: [{ bookId: 42, title: "Dune", isbn: "9780306406157", loanCount: 4 }] })
        : undefined,
    (url) =>
      url.pathname === "/api/reports/loans"
        ? json({
            ...range,
            active: [loan({ id: 101 })],
            overdue: [loan({ id: 102, isOverdue: true, status: "OVERDUE" })],
            totals: { active: 1, overdue: 1 },
          })
        : undefined,
    (url) =>
      url.pathname === "/api/reports/fines-collected"
        ? json({ ...range, rows: [fine({ status: "PAID", paidAt: "2026-12-05T10:00:00.000Z" })], total: "12.00" })
        : undefined,
    (url) => (url.pathname === "/api/reports/new-members" ? json({ ...range, rows: [], count: 0 }) : undefined),
  );
}

const setDate = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(new RegExp(label)), { target: { value } });

beforeEach(() => installDomPolyfills());
afterEach(() => vi.unstubAllGlobals());

describe("ReportsView", () => {
  it("loads most-borrowed for the default range and links to the Excel export and print page", async () => {
    const fetchMock = routes();
    renderWithIntl(withQueryClient(<ReportsView defaultRange={range} />));

    expect(await screen.findByText("Dune")).toBeInTheDocument();
    expect(screen.getByTestId("report-summary")).toHaveTextContent("1 book in the list");
    const call = callsTo(fetchMock, "GET", "/api/reports/most-borrowed")[0]?.[0] as string;
    expect(call).toContain("from=2026-12-01");
    expect(call).toContain("to=2026-12-11");

    const exportLink = screen.getByRole("link", { name: "Export to Excel" });
    expect(exportLink).toHaveAttribute("href", "/api/reports/most-borrowed/export?format=xlsx&from=2026-12-01&to=2026-12-11&locale=en");
    const print = screen.getByRole("link", { name: "Print / Save as PDF" });
    expect(print).toHaveAttribute("href", "/en/admin/reports/print?type=most-borrowed&from=2026-12-01&to=2026-12-11");
    expect(print).toHaveAttribute("target", "_blank");
  });

  it("switches tabs: loans shows overdue and on-loan sections, fines shows the total and the links follow the tab", async () => {
    const fetchMock = routes();
    const user = userEvent.setup();
    renderWithIntl(withQueryClient(<ReportsView defaultRange={range} />));
    await screen.findByText("Dune");

    await user.click(screen.getByRole("tab", { name: "Active & overdue loans" }));
    expect(await screen.findByRole("heading", { name: "Overdue (1)" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "On loan (1)" })).toBeInTheDocument();
    expect(screen.getByTestId("report-summary")).toHaveTextContent("1 on loan, 1 overdue");
    expect(screen.getByRole("link", { name: "Print / Save as PDF" })).toHaveAttribute(
      "href",
      expect.stringContaining("type=loans"),
    );

    await user.click(screen.getByRole("tab", { name: "Fines collected" }));
    expect(await screen.findByText("Returned 6 days late")).toBeInTheDocument();
    expect(screen.getByTestId("report-summary")).toHaveTextContent("1 fine collected, total 12.00 EGP");
    expect(screen.getByRole("link", { name: "Export to Excel" })).toHaveAttribute(
      "href",
      expect.stringContaining("/reports/fines-collected/export"),
    );

    await user.click(screen.getByRole("tab", { name: "New members" }));
    expect(await screen.findByText("No results for this period")).toBeInTheDocument();
    expect(callsTo(fetchMock, "GET", "/api/reports/new-members")).toHaveLength(1);
  });

  it("refetches when the range changes", async () => {
    const fetchMock = routes();
    renderWithIntl(withQueryClient(<ReportsView defaultRange={range} />));
    await screen.findByText("Dune");

    setDate("From", "2026-11-15");
    await waitFor(() => expect(callsTo(fetchMock, "GET", "/api/reports/most-borrowed")).toHaveLength(2));
    expect(callsTo(fetchMock, "GET", "/api/reports/most-borrowed")[1]?.[0]).toContain("from=2026-11-15");
  });

  it("validates the range: shows the error, sends no request, and disables both exports", async () => {
    const fetchMock = routes();
    renderWithIntl(withQueryClient(<ReportsView defaultRange={range} />));
    await screen.findByText("Dune");
    const before = fetchMock.mock.calls.length;

    setDate("To", "2026-11-01");
    expect(await screen.findByText("The start date must be before the end date")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Export to Excel" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export to Excel" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Print / Save as PDF" })).toBeDisabled();
    expect(screen.queryByText("Dune")).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.length).toBe(before);

    setDate("To", "2026-12-20");
    expect(await screen.findByRole("link", { name: "Export to Excel" })).toBeInTheDocument();
    expect(screen.queryByText("The start date must be before the end date")).not.toBeInTheDocument();
  });

  it("shows an error state with retry when the request fails", async () => {
    stubFetch((url) =>
      url.pathname === "/api/reports/most-borrowed"
        ? json({ statusCode: 500, error: "INTERNAL_ERROR", message: "boom" }, 500)
        : undefined,
    );
    renderWithIntl(withQueryClient(<ReportsView defaultRange={range} />));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the list");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
