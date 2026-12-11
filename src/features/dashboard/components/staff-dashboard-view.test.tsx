import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/components/forms/test-utils";
import {
  apiError,
  json,
  loan,
  MEMBER,
  stubFetch,
  withQueryClient,
} from "@/features/loans/test-fixtures";
import type { StaffDashboard } from "../dashboard.types";
import { StaffDashboardView } from "./staff-dashboard-view";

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
  overdueCount: 0,
  overdueLoans: [],
  pendingMembers: [],
  pendingMembersCount: 0,
  readyReservationsCount: 0,
};

function renderView(data: StaffDashboard | Response) {
  stubFetch((url) =>
    url.pathname === "/api/dashboard/staff"
      ? data instanceof Response
        ? data
        : json(data)
      : undefined,
  );
  return renderWithIntl(withQueryClient(<StaffDashboardView />));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("StaffDashboardView", () => {
  it("offers the four quick actions straight away, issue first: two open dialogs, two navigate", async () => {
    const user = userEvent.setup();
    renderView(empty);
    const actions = screen.getByRole("region", { name: "Quick actions" });
    const links = within(actions).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/staff/members", "/"]);
    const buttons = within(actions).getAllByRole("button");
    expect(buttons.map((button) => button.textContent)).toEqual([
      expect.stringContaining("Issue a book"),
      expect.stringContaining("Return a book"),
    ]);

    await user.click(within(actions).getByRole("button", { name: /Issue a book/ }));
    expect(openIssue).toHaveBeenCalledTimes(1);
    await user.click(within(actions).getByRole("button", { name: /Return a book/ }));
    expect(openReturn).toHaveBeenCalledTimes(1);
    await screen.findByText("No overdue loans");
  });

  it("renders the counts, the overdue loans and the pending members with their links", async () => {
    renderView({
      today: { issued: 4, returned: 2 },
      overdueCount: 12,
      overdueLoans: [
        loan({ id: 101, dueDate: "2026-11-01", isOverdue: true, status: "OVERDUE" }),
        loan({
          id: 102,
          book: { id: 43, title: "Emma", isbn: "9780141439587" },
          member: { id: 8, fullName: "Omar Reader" },
          dueDate: "2026-11-05",
          isOverdue: true,
        }),
      ],
      pendingMembers: [
        {
          ...MEMBER,
          id: 31,
          fullName: "Nour Newcomer",
          email: "nour@example.com",
          status: "PENDING",
        },
      ],
      pendingMembersCount: 3,
      readyReservationsCount: 5,
    });

    await screen.findByText("Showing 2 of 12");
    const stats = screen.getByRole("region", { name: "Today at a glance" });
    const stat = (label: string) => within(stats).getByText(label).closest("a");
    expect(stat("Issued today")).toBeNull(); // plain cards: no link
    expect(within(stats).getByText("Issued today").parentElement).toHaveTextContent("4");
    expect(within(stats).getByText("Returned today").parentElement).toHaveTextContent("2");
    expect(stat("Overdue loans")).toHaveAttribute("href", "/staff/loans?status=OVERDUE");
    expect(stat("Overdue loans")).toHaveTextContent("12");
    expect(stat("Awaiting approval")).toHaveAttribute("href", "/staff/members?status=PENDING");
    expect(stat("Awaiting approval")).toHaveTextContent("3");
    expect(stat("Ready for pickup")).toHaveAttribute("href", "/staff/reservations");
    expect(stat("Ready for pickup")).toHaveTextContent("5");

    const overdue = screen.getByRole("list", { name: "Overdue loans" });
    expect(within(overdue).getByRole("link", { name: "Dune" })).toHaveAttribute(
      "href",
      "/books/42",
    );
    expect(within(overdue).getByRole("link", { name: "Mona Member" })).toHaveAttribute(
      "href",
      "/staff/members/7",
    );
    expect(within(overdue).getByRole("link", { name: "Emma" })).toHaveAttribute(
      "href",
      "/books/43",
    );
    expect(screen.getByText("Showing 2 of 12")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View all overdue loans/ })).toHaveAttribute(
      "href",
      "/staff/loans?status=OVERDUE",
    );

    const pending = screen.getByRole("list", { name: "Members awaiting approval" });
    expect(within(pending).getByText("Nour Newcomer")).toBeInTheDocument();
    expect(within(pending).getByText("nour@example.com")).toBeInTheDocument();
    expect(within(pending).getByRole("link", { name: "Review" })).toHaveAttribute(
      "href",
      "/staff/members/31",
    );
    expect(screen.getByText("Showing 1 of 3")).toBeInTheDocument();
  });

  it("shows friendly empty states when nothing needs attention", async () => {
    renderView(empty);
    expect(await screen.findByText("No overdue loans")).toBeInTheDocument();
    expect(screen.getByText("No pending registrations")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /View all overdue loans/ })).not.toBeInTheDocument();
  });

  it("shows a loading state first", () => {
    renderView(empty);
    expect(screen.getAllByRole("status", { name: "Loading…" })).toHaveLength(2);
  });

  it("keeps the quick actions and offers a retry when the data cannot be loaded", async () => {
    renderView(apiError(500, "INTERNAL_ERROR", "Boom"));
    expect(await screen.findByText("Could not load the dashboard")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Issue a book/ })).toBeInTheDocument();
  });
});
