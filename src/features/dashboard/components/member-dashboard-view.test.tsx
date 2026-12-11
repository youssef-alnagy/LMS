import { screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/components/forms/test-utils";
import { apiError, json, loan, reservation, stubFetch, withQueryClient } from "@/features/loans/test-fixtures";
import type { MemberDashboard } from "../dashboard.types";
import { MemberDashboardView } from "./member-dashboard-view";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const empty: MemberDashboard = { currentLoans: [], reservations: [], unpaidFinesTotal: "0.00", unreadNotifications: 0 };

function renderView(data: MemberDashboard | Response) {
  stubFetch((url) => (url.pathname === "/api/dashboard/member" ? (data instanceof Response ? data : json(data)) : undefined));
  return renderWithIntl(withQueryClient(<MemberDashboardView />));
}

beforeEach(() => {
  // "Today" for the due-soon badge (the test provider has no library timezone, so the machine's is used).
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("MemberDashboardView", () => {
  it("renders current loans with overdue and due-soon badges, reservations and the summary counts", async () => {
    renderView({
      currentLoans: [
        loan({ id: 1, book: { id: 1, title: "Overdue Book", isbn: "9780306406157" }, dueDate: "2026-12-01", isOverdue: true }),
        loan({ id: 2, book: { id: 2, title: "Soon Book", isbn: "9780306406157" }, dueDate: "2026-12-12" }),
        loan({ id: 3, book: { id: 3, title: "Later Book", isbn: "9780306406157" }, dueDate: "2027-01-20" }),
      ],
      reservations: [
        reservation({ id: 10, book: { id: 4, title: "Waiting Book", isbn: "9780306406157" }, status: "PENDING", queuePosition: 3 }),
        reservation({ id: 11, book: { id: 5, title: "Ready Book", isbn: "9780306406157" }, status: "READY", queuePosition: null, expiresAt: "2026-12-14T10:00:00.000Z" }),
      ],
      unpaidFinesTotal: "0.00",
      unreadNotifications: 4,
    });

    const loans = await screen.findByRole("list", { name: "Current loans" });
    const row = (title: string) => within(loans).getByText(title).closest("li")!;
    expect(within(row("Overdue Book")).getByText("Overdue")).toBeInTheDocument();
    expect(within(row("Overdue Book")).queryByText("Due soon")).not.toBeInTheDocument();
    expect(within(row("Soon Book")).getByText("Due soon")).toBeInTheDocument();
    expect(within(row("Soon Book")).getByText("On loan")).toBeInTheDocument();
    expect(within(row("Later Book")).queryByText("Due soon")).not.toBeInTheDocument();
    expect(within(loans).getByRole("link", { name: "Soon Book" })).toHaveAttribute("href", "/books/2");

    const reservations = screen.getByRole("list", { name: "My reservations" });
    expect(within(row2(reservations, "Waiting Book")).getByText("Queue position #3")).toBeInTheDocument();
    expect(within(row2(reservations, "Waiting Book")).getByText("Waiting")).toBeInTheDocument();
    expect(within(row2(reservations, "Ready Book")).getByText("Ready for pickup")).toBeInTheDocument();
    expect(within(row2(reservations, "Ready Book")).getByText(/Held for you until/)).toBeInTheDocument();

    const summary = screen.getByRole("region", { name: "Summary" });
    expect(within(summary).getByText("Books on loan").closest("a")).toHaveAttribute("href", "/my/loans");
    expect(within(summary).getByText("Books on loan").closest("a")).toHaveTextContent("3");
    expect(within(summary).getByText("Open reservations").closest("a")).toHaveTextContent("2");
    expect(within(summary).getByText("Unread notifications").closest("a")).toHaveAttribute("href", "/my/notifications");
    expect(within(summary).getByText("Unread notifications").closest("a")).toHaveTextContent("4");
    expect(screen.getByRole("link", { name: "Browse the catalogue" })).toHaveAttribute("href", "/");
    expect(screen.queryByText(/cannot borrow or reserve/)).not.toBeInTheDocument();
  });

  it("warns about unpaid fines (BR-07) and links to the fines page", async () => {
    renderView({ ...empty, unpaidFinesTotal: "12.50" });
    await screen.findByText("12.50 EGP");
    const summary = screen.getByRole("region", { name: "Summary" });
    expect(within(summary).getByText("Unpaid fines").closest("a")).toHaveAttribute("href", "/my/fines");
    expect(within(summary).getByText("Unpaid fines").closest("a")).toHaveTextContent("12.50 EGP");
    const warning = screen.getByText(/cannot borrow or reserve books/).closest("[role=alert]") as HTMLElement;
    expect(within(warning).getByRole("link", { name: "View my fines" })).toHaveAttribute("href", "/my/fines");
  });

  it("shows empty states and a zero fines total for a member with no activity", async () => {
    renderView(empty);
    expect(await screen.findByText("You have no books on loan")).toBeInTheDocument();
    expect(screen.getByText("You have no reservations")).toBeInTheDocument();
    expect(screen.getByText("0.00 EGP")).toBeInTheDocument();
    expect(screen.queryByText(/cannot borrow or reserve/)).not.toBeInTheDocument();
  });

  it("shows loading placeholders first", () => {
    renderView(empty);
    expect(screen.getAllByRole("status", { name: "Loading…" })).toHaveLength(2);
  });

  it("offers a retry when the data cannot be loaded", async () => {
    renderView(apiError(500, "INTERNAL_ERROR", "Boom"));
    expect(await screen.findByText("Could not load your dashboard")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});

function row2(list: HTMLElement, title: string): HTMLElement {
  return within(list).getByText(title).closest("li")!;
}
