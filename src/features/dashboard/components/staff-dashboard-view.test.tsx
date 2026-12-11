import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/components/forms/test-utils";
import { apiError, json, loan, MEMBER, reservation, stubFetch, withQueryClient } from "@/features/loans/test-fixtures";
import type { StaffDashboard } from "../dashboard.types";
import { StaffDashboardView } from "./staff-dashboard-view";
import { StaffQuickActions } from "./staff-quick-actions";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const openIssue = vi.fn();
const openReturn = vi.fn();
vi.mock("@/features/loans/components/circulation/circulation-dialogs-provider", () => ({
  useCirculationDialogs: () => ({ openIssue, openReturn }),
}));

const empty: StaffDashboard = {
  today: { issued: 0, returned: 0 },
  activeLoansCount: 0,
  overdueCount: 0,
  overdueLoans: [],
  pendingMembers: [],
  pendingMembersCount: 0,
  readyReservationsCount: 0,
  readyReservations: [],
  unpaidFines: { total: "0.00", count: 0 },
  recentActivity: [],
};

const busy: StaffDashboard = {
  today: { issued: 4, returned: 2 },
  activeLoansCount: 9,
  overdueCount: 12,
  overdueLoans: [
    loan({ id: 101, dueDate: "2026-11-01", isOverdue: true, status: "OVERDUE" }),
    loan({ id: 102, book: { id: 43, title: "Emma", isbn: "9780141439587" }, member: { id: 8, fullName: "Omar Reader" }, dueDate: "2026-11-05", isOverdue: true }),
  ],
  pendingMembers: [{ ...MEMBER, id: 31, fullName: "Nour Newcomer", email: "nour@example.com", status: "PENDING" }],
  pendingMembersCount: 3,
  readyReservationsCount: 5,
  readyReservations: [reservation({ id: 7, book: { id: 50, title: "Hamlet", isbn: "9780141439587" }, member: { id: 9, fullName: "Hana Holder" }, status: "READY", expiresAt: "2026-12-12T10:00:00.000Z" })],
  unpaidFines: { total: "27.50", count: 2 },
  recentActivity: [
    { id: 3, action: "LOAN_ISSUED", createdAt: "2026-12-11T09:00:00.000Z", actor: { id: 2, fullName: "Layla Librarian" }, book: { id: 42, title: "Dune" }, member: { id: 7, fullName: "Mona Member" } },
    { id: 2, action: "ROLE_CHANGED", createdAt: "2026-12-10T09:00:00.000Z", actor: { id: 1, fullName: "Ada Admin" }, book: null, member: { id: 2, fullName: "Layla Librarian" } },
  ],
  library: { titles: 23, copiesTotal: 61, copiesAvailable: 54, activeMembers: 12, activeLibrarians: 3, activeAdmins: 1 },
};

function renderView(data: StaffDashboard | Response) {
  stubFetch((url) => (url.pathname === "/api/dashboard/staff" ? (data instanceof Response ? data : json(data)) : undefined));
  return renderWithIntl(withQueryClient(<StaffDashboardView />));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("StaffQuickActions", () => {
  it("opens the shared Issue and Return dialogs without a member and links to the create pages", async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    renderWithIntl(<StaffQuickActions />);
    const group = screen.getByRole("group", { name: "Quick actions" });
    await user.click(within(group).getByRole("button", { name: /Issue book/ }));
    expect(openIssue).toHaveBeenCalledWith();
    await user.click(within(group).getByRole("button", { name: /Return book/ }));
    expect(openReturn).toHaveBeenCalledWith();
    expect(within(group).getByRole("link", { name: /New member/ })).toHaveAttribute("href", "/staff/members/new");
    expect(within(group).getByRole("link", { name: /New book/ })).toHaveAttribute("href", "/staff/books/new");
  });
});

describe("StaffDashboardView", () => {
  it("renders linked metric tiles with their context lines", async () => {
    renderView(busy);
    await screen.findByText("4 issued · 2 returned today");
    const metrics = screen.getByRole("region", { name: "Library today" });
    const tile = (label: string) => within(metrics).getByText(label).closest("a")!;
    expect(tile("Active loans")).toHaveAttribute("href", "/staff/loans");
    expect(tile("Active loans")).toHaveTextContent("9");
    expect(tile("Active loans")).toHaveTextContent("4 issued · 2 returned today");
    expect(tile("Overdue")).toHaveAttribute("href", "/staff/loans?status=OVERDUE");
    expect(tile("Overdue")).toHaveTextContent("12");
    expect(tile("Ready for pickup")).toHaveAttribute("href", "/staff/reservations?status=READY");
    expect(tile("Ready for pickup")).toHaveTextContent("5");
    expect(tile("Approvals")).toHaveAttribute("href", "/staff/members?status=PENDING");
    expect(tile("Approvals")).toHaveTextContent("3");
    expect(tile("Unpaid fines")).toHaveAttribute("href", "/staff/fines");
    expect(tile("Unpaid fines")).toHaveTextContent("27.50 EGP");
    expect(tile("Unpaid fines")).toHaveTextContent("2 unpaid fines");
  });

  it("lists what needs attention with links, and the recent activity with its object links", async () => {
    renderView(busy);
    const overdue = await screen.findByRole("list", { name: "Overdue loans" });
    expect(within(overdue).getByRole("link", { name: "Dune" })).toHaveAttribute("href", "/books/42");
    expect(within(overdue).getByRole("link", { name: "Mona Member" })).toHaveAttribute("href", "/staff/members/7");
    expect(within(overdue).getByRole("link", { name: "Emma" })).toHaveAttribute("href", "/books/43");
    expect(within(overdue).getByText("40 days overdue")).toBeInTheDocument(); // due 2026-11-01, today 2026-12-11
    const attention = screen.getByRole("region", { name: "Overdue loans" });
    expect(within(attention).getByRole("link", { name: /View all/ })).toHaveAttribute("href", "/staff/loans?status=OVERDUE");

    const ready = screen.getByRole("list", { name: "Ready for pickup" });
    expect(within(ready).getByRole("link", { name: "Hamlet" })).toHaveAttribute("href", "/books/50");
    expect(within(ready).getByRole("link", { name: "Hana Holder" })).toHaveAttribute("href", "/staff/members/9");

    const pending = screen.getByRole("list", { name: "Pending approvals" });
    expect(within(pending).getByRole("link", { name: "Nour Newcomer" })).toHaveAttribute("href", "/staff/members/31");
    expect(within(pending).getByText("nour@example.com")).toBeInTheDocument();

    const activity = screen.getByRole("list", { name: "Recent activity" });
    const issued = within(activity).getAllByRole("listitem")[0]!;
    expect(issued).toHaveTextContent("Layla Librarian issued Dune to Mona Member");
    expect(within(issued).getByRole("link", { name: "Dune" })).toHaveAttribute("href", "/books/42");
    expect(within(issued).getByRole("link", { name: "Mona Member" })).toHaveAttribute("href", "/staff/members/7");
    const role = within(activity).getAllByRole("listitem")[1]!;
    expect(role).toHaveTextContent("Ada Admin changed the role of Layla Librarian");
    expect(within(role).getByRole("link", { name: "Layla Librarian" })).toHaveAttribute("href", "/admin/users/2");
  });

  it("shows the admin extras (audit log link, library at a glance) only when the server sent them", async () => {
    renderView(busy);
    expect(await screen.findByRole("link", { name: /View audit log/ })).toHaveAttribute("href", "/admin/audit-log");
    const glance = screen.getByText("Library at a glance").closest("div")!.parentElement!;
    expect(glance).toHaveTextContent("23");
    expect(glance).toHaveTextContent("54 of 61");
    expect(glance).toHaveTextContent("12");
    expect(glance).toHaveTextContent("Active librarians3");
    expect(screen.getByRole("link", { name: /Manage accounts/ })).toHaveAttribute("href", "/admin/users");
  });

  it("hides the admin extras for a librarian response", async () => {
    renderView({ ...busy, library: undefined });
    await screen.findByRole("list", { name: "Recent activity" });
    expect(screen.queryByRole("link", { name: /View audit log/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Library at a glance")).not.toBeInTheDocument();
  });

  it("shows short empty lines and calm tiles when nothing needs attention", async () => {
    renderView(empty);
    expect(await screen.findByText("No overdue loans")).toBeInTheDocument();
    expect(screen.getByText("No holds waiting at the desk")).toBeInTheDocument();
    expect(screen.getByText("No registrations waiting")).toBeInTheDocument();
    expect(screen.getByText("No activity yet")).toBeInTheDocument();
    expect(screen.getByText("Nothing overdue")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /View all/ })).not.toBeInTheDocument();
  });

  it("shows loading skeletons first", () => {
    renderView(empty);
    expect(screen.getAllByRole("status", { name: "Loading…" })).toHaveLength(2);
  });

  it("offers a retry when the data cannot be loaded", async () => {
    renderView(apiError(500, "INTERNAL_ERROR", "Boom"));
    expect(await screen.findByText("Could not load the dashboard")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
