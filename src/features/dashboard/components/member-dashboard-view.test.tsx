import { screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/components/forms/test-utils";
import { apiError, json, loan, paginated, reservation, stubFetch, withQueryClient } from "@/features/loans/test-fixtures";
import type { BookListItem } from "@/features/books/books.types";
import type { MemberDashboard } from "../dashboard.types";
import { MemberDashboardView } from "./member-dashboard-view";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
// The cover is a presentation detail (next/image); the list only needs the book's own links.
vi.mock("@/features/books/components/book-cover", () => ({ BookCover: () => null }));

const empty: MemberDashboard = { currentLoans: [], reservations: [], unpaidFinesTotal: "0.00", unreadNotifications: 0 };

const newBook: BookListItem = {
  id: 90,
  title: "Fresh Arrival",
  isbn: "9780306406157",
  authors: [{ id: 1, name: "Ann Author" }],
  category: { id: 1, name: "Fiction" },
  language: "en",
  publicationYear: 2026,
  availableCopies: 1,
  totalCopies: 1,
  isAvailable: true,
  archived: false,
  coverUrl: null,
  excerpt: null,
};

function renderView(data: MemberDashboard | Response, books: Response = json(paginated([newBook]))) {
  stubFetch(
    (url) => (url.pathname === "/api/dashboard/member" ? (data instanceof Response ? data : json(data)) : undefined),
    (url) => (url.pathname === "/api/books" ? books : undefined),
  );
  return renderWithIntl(withQueryClient(<MemberDashboardView />));
}

beforeEach(() => {
  // "Today" for the due-soon marker (the test provider has no library timezone, so the machine's is used).
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("MemberDashboardView", () => {
  it("lists loans with overdue / due-soon markers and reservations, and summarises them in the tiles", async () => {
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
      unpaidFinesTotal: "12.50",
      unreadNotifications: 4,
    });

    const loans = await screen.findByRole("list", { name: "My loans" });
    const row = (list: HTMLElement, title: string) => within(list).getByText(title).closest("li")!;
    expect(within(row(loans, "Overdue Book")).getByText("Overdue")).toBeInTheDocument();
    expect(within(row(loans, "Overdue Book")).getByText(/10 days overdue/)).toBeInTheDocument();
    expect(within(row(loans, "Soon Book")).getByText(/Due soon/)).toBeInTheDocument();
    expect(within(row(loans, "Later Book")).queryByText(/Due soon/)).not.toBeInTheDocument();
    expect(within(loans).getByRole("link", { name: "Soon Book" })).toHaveAttribute("href", "/books/2");

    const reservations = screen.getByRole("list", { name: "My reservations" });
    expect(within(row(reservations, "Waiting Book")).getByText("Queue position #3")).toBeInTheDocument();
    expect(within(row(reservations, "Ready Book")).getByText("Ready for pickup")).toBeInTheDocument();
    expect(within(row(reservations, "Ready Book")).getByText(/Held until/)).toBeInTheDocument();

    const tiles = screen.getByRole("region", { name: "Summary" });
    const tile = (label: string) => within(tiles).getByText(label).closest("a")!;
    expect(tile("On loan")).toHaveAttribute("href", "/my/loans");
    expect(tile("On loan")).toHaveTextContent("3");
    expect(tile("Due soon or overdue")).toHaveTextContent("2");
    expect(tile("Due soon or overdue")).toHaveTextContent("1 overdue · 1 due soon");
    expect(tile("Ready for pickup")).toHaveAttribute("href", "/my/reservations");
    expect(tile("Ready for pickup")).toHaveTextContent("1");
    expect(tile("Unpaid fines")).toHaveAttribute("href", "/my/fines");
    expect(tile("Unpaid fines")).toHaveTextContent("12.50 EGP");
  });

  it("lists the newest catalogue books", async () => {
    renderView(empty);
    const recent = await screen.findByRole("list", { name: "Recently added" });
    expect(within(recent).getByRole("link", { name: "Fresh Arrival" })).toHaveAttribute("href", "/books/90");
    expect(within(recent).getByText("Ann Author")).toBeInTheDocument();
  });

  it("shows short empty lines and a zero fines total for a member with no activity", async () => {
    renderView(empty, json(paginated([])));
    expect(await screen.findByText(/You have no books on loan/)).toBeInTheDocument();
    expect(screen.getByText(/You have no reservations/)).toBeInTheDocument();
    expect(await screen.findByText("No books in the catalogue yet")).toBeInTheDocument();
    expect(screen.getByText("0.00 EGP")).toBeInTheDocument();
  });

  it("shows loading placeholders first", () => {
    renderView(empty);
    expect(screen.getAllByRole("status", { name: "Loading…" }).length).toBeGreaterThanOrEqual(2);
  });

  it("offers a retry per section: the dashboard failing does not hide the new books, and the reverse", async () => {
    renderView(apiError(500, "INTERNAL_ERROR", "Boom"));
    expect((await screen.findAllByText("Could not load your dashboard")).length).toBe(2);
    expect(screen.getAllByRole("button", { name: "Try again" }).length).toBe(2);
    expect(await screen.findByRole("link", { name: "Fresh Arrival" })).toBeInTheDocument();
  });

  it("keeps the member's loans when only the new books fail", async () => {
    renderView(empty, apiError(500, "INTERNAL_ERROR", "Boom"));
    expect(await screen.findByText("Could not load the new books")).toBeInTheDocument();
    expect(screen.getByText(/You have no books on loan/)).toBeInTheDocument();
  });
});
