import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { callsTo, json, MEMBER, paginated, stubFetch, withQueryClient } from "@/features/loans/test-fixtures";
import type { UserSummary } from "@/features/users/users.types";
import type { AuditLogDto } from "../audit-log.types";
import { AuditLogTable } from "./audit-log-table";

const nav = vi.hoisted(() => ({ search: "", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace }),
  usePathname: () => "/en/admin/audit-log",
  useSearchParams: () => new URLSearchParams(nav.search),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const admin: UserSummary = { id: 1, fullName: "Ada Admin", email: "admin@library.local", role: "ADMIN", status: "ACTIVE" };
const librarian: UserSummary = { id: 2, fullName: "Lena Librarian", email: "lib@library.local", role: "LIBRARIAN", status: "ACTIVE" };

const logs: AuditLogDto[] = [
  {
    id: 3,
    action: "POLICY_CHANGED",
    actor: admin,
    entityType: "policy",
    entityId: 1,
    details: {
      before: { loanPeriodDays: 14, maxActiveLoans: 5, dailyFineRate: "2.00" },
      after: { loanPeriodDays: 21, maxActiveLoans: 5, dailyFineRate: "2.50" },
    },
    createdAt: "2026-12-10T10:00:00.000Z",
  },
  {
    id: 2,
    action: "FINE_WAIVED",
    actor: admin,
    entityType: "fine",
    entityId: 9,
    details: { reason: "Library error", amount: "12.00" },
    createdAt: "2026-12-09T10:00:00.000Z",
  },
  {
    id: 1,
    action: "LOAN_ISSUED",
    actor: librarian,
    entityType: "loan",
    entityId: 101,
    details: { memberId: MEMBER.id, bookId: 42, dueDate: "2026-12-24", fromReservation: null },
    createdAt: "2026-12-08T10:00:00.000Z",
  },
];

function routes(rows: AuditLogDto[] = logs) {
  return stubFetch(
    (url) => (url.pathname === "/api/audit-logs" ? json(paginated(rows)) : undefined),
    (url) => {
      if (url.pathname !== "/api/users") return undefined;
      const role = url.searchParams.get("role");
      return json(paginated(role === "ADMIN" ? [admin] : [librarian]));
    },
  );
}

/** Waits until the table shows `count` rows including the header, and returns it. */
async function tableWithRows(count: number): Promise<HTMLElement> {
  const table = await screen.findByRole("table");
  await waitFor(() => expect(within(table).getAllByRole("row")).toHaveLength(count));
  return table;
}

const renderTable = () => renderWithIntl(withQueryClient(<AuditLogTable />));

beforeEach(() => {
  installDomPolyfills();
  nav.search = "";
  nav.replace.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("AuditLogTable", () => {
  it("shows time, actor, translated action, target and readable details", async () => {
    routes();
    renderTable();
    const table = await tableWithRows(4);

    const policyRow = within(table).getByText("Policies changed").closest("tr")!;
    expect(within(policyRow).getByText("Ada Admin")).toBeInTheDocument();
    expect(within(policyRow).getByText("Administrator")).toBeInTheDocument();
    expect(policyRow).toHaveTextContent("Policies #1");
    // Only the fields that changed, with translated labels; unchanged ones stay out.
    expect(within(policyRow).getByText("Loan period (days): 14 → 21")).toBeInTheDocument();
    expect(within(policyRow).getByText("Daily fine rate (EGP): 2.00 EGP → 2.50 EGP")).toBeInTheDocument();
    expect(within(policyRow).queryByText(/Maximum active loans/)).not.toBeInTheDocument();

    const fineRow = within(table).getByText("Fine waived").closest("tr")!;
    expect(fineRow).toHaveTextContent("Fine #9");
    expect(within(fineRow).getByText("Waived 12.00 EGP")).toBeInTheDocument();
    expect(within(fineRow).getByText("Reason: Library error")).toBeInTheDocument();

    const loanRow = within(table).getByText("Book issued").closest("tr")!;
    expect(within(loanRow).getByText("Lena Librarian")).toBeInTheDocument();
    expect(within(loanRow).getByRole("link", { name: /Member 7/ })).toHaveAttribute("href", "/staff/members/7");
    expect(within(loanRow).getByRole("link", { name: /Book 42/ })).toHaveAttribute("href", "/books/42");
  });

  it("shows role changes as from → to with translated roles", async () => {
    routes([
      { id: 4, action: "ROLE_CHANGED", actor: admin, entityType: "user", entityId: 12, details: { from: "MEMBER", to: "LIBRARIAN" }, createdAt: "2026-12-10T10:00:00.000Z" },
    ]);
    renderTable();
    const table = await tableWithRows(2);
    expect(within(table).getByText("Member → Librarian")).toBeInTheDocument();
    expect(table).toHaveTextContent("User #12");
  });

  it("shows an empty state", async () => {
    routes([]);
    renderTable();
    expect(await screen.findByText("No audit entries found")).toBeInTheDocument();
  });

  it("sends the actor and date filters from the URL to the API", async () => {
    nav.search = "actorId=2&from=2026-12-01&to=2026-12-10&action=LOAN_ISSUED";
    const fetchMock = routes();
    renderTable();
    await tableWithRows(4);
    const url = new URL(String(callsTo(fetchMock, "GET", "/api/audit-logs")[0]![0]), "http://localhost");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      actorId: "2",
      from: "2026-12-01",
      to: "2026-12-10",
      action: "LOAN_ISSUED",
      page: "1",
    });
    expect(screen.getByLabelText("From")).toHaveValue("2026-12-01");
    expect(screen.getByLabelText("To")).toHaveValue("2026-12-10");
  });

  it("ignores malformed URL filters and lists staff accounts as actor options", async () => {
    nav.search = "actorId=abc&from=yesterday";
    const fetchMock = routes();
    renderTable();
    await tableWithRows(4);
    const url = new URL(String(callsTo(fetchMock, "GET", "/api/audit-logs")[0]![0]), "http://localhost");
    expect(url.searchParams.has("actorId")).toBe(false);
    expect(url.searchParams.has("from")).toBe(false);
    await userEvent.setup().click(screen.getByRole("button", { name: /^Filters/ }));
    await userEvent.setup().click(screen.getByRole("combobox", { name: "Performed by" }));
    expect(await screen.findByRole("option", { name: "Lena Librarian" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Ada Admin" })).toBeInTheDocument();
  });

  it("writes a chosen actor and date to the URL and returns to page 1", async () => {
    nav.search = "page=3";
    routes();
    const user = userEvent.setup();
    renderTable();
    await user.click(screen.getByRole("button", { name: /^Filters/ }));
    await user.click(screen.getByRole("combobox", { name: "Performed by" }));
    await user.click(await screen.findByRole("option", { name: "Lena Librarian" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/en/admin/audit-log?actorId=2", { scroll: false });
  });
});
