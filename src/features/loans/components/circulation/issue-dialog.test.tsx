import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { Toaster } from "@/components/ui/toast";
import {
  apiError,
  callsTo,
  json,
  loan,
  lookupResult,
  MEMBER,
  paginated,
  reservation,
  stubFetch,
  withQueryClient,
  type Route,
} from "../../test-fixtures";
import { IssueDialog } from "./issue-dialog";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

beforeAll(installDomPolyfills);
afterEach(() => vi.unstubAllGlobals());

const memberItem = { ...MEMBER, activeLoans: 1, unpaidFinesTotal: "0.00" };
const pending = {
  ...memberItem,
  id: 9,
  fullName: "Pat Pending",
  email: "pat@example.com",
  status: "PENDING",
};
const dune = {
  id: 42,
  title: "Dune",
  isbn: "9780306406157",
  authors: [{ id: 1, name: "Frank Herbert" }],
  category: { id: 1, name: "Fiction" },
  language: "en",
  publicationYear: 1965,
  availableCopies: 3,
  totalCopies: 5,
  isAvailable: true,
  archived: false,
};

const membersRoute: Route = (url) =>
  url.pathname === "/api/members" ? json(paginated([memberItem, pending])) : undefined;
const booksRoute =
  (items = [dune]): Route =>
  (url) =>
    url.pathname === "/api/books" ? json(paginated(items)) : undefined;
const lookupRoute =
  (overrides = {}): Route =>
  (url) =>
    url.pathname === "/api/members/lookup" ? json(lookupResult(overrides)) : undefined;

function renderDialog() {
  return renderWithIntl(
    withQueryClient(
      <>
        <IssueDialog open onOpenChange={() => {}} />
        <Toaster />
      </>,
    ),
  );
}

function renderForMember(memberId: number) {
  return renderWithIntl(
    withQueryClient(
      <>
        <IssueDialog open memberId={memberId} onOpenChange={() => {}} />
        <Toaster />
      </>,
    ),
  );
}

async function chooseMember(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("combobox", { name: "Member" }));
  await user.click(await screen.findByRole("option", { name: /Mona Member/ }));
}

async function openBooks(user: ReturnType<typeof userEvent.setup>) {
  const combo = screen.getByRole("combobox", { name: "Book" });
  await waitFor(() => expect(combo).toBeEnabled());
  await user.click(combo);
}

describe("IssueDialog", () => {
  it("shows the book field disabled until a member is chosen, and lists non-active members as disabled", async () => {
    stubFetch(membersRoute, booksRoute(), lookupRoute());
    const user = userEvent.setup();
    renderDialog();

    expect(screen.getByRole("combobox", { name: "Book" })).toBeDisabled();
    expect(screen.getByText("Choose a member first.")).toBeInTheDocument();

    await user.click(screen.getByRole("combobox", { name: "Member" }));
    const mona = await screen.findByRole("option", { name: /Mona Member/ });
    expect(within(mona).getByText("mona@example.com")).toBeInTheDocument();
    expect(within(mona).getByText("Active")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Pat Pending/ })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("shows eligibility, offers available books, issues by id and shows the receipt", async () => {
    const fetchMock = stubFetch(membersRoute, booksRoute(), lookupRoute(), (url, init) =>
      url.pathname === "/api/loans" && init?.method === "POST"
        ? json(loan({ dueDate: "2027-01-15" }), 201)
        : undefined,
    );
    const user = userEvent.setup();
    renderDialog();

    await chooseMember(user);
    expect(await screen.findByText("1 of 5")).toBeInTheDocument();
    expect(screen.getByText("Active loans")).toBeInTheDocument();

    await openBooks(user);
    const option = await screen.findByRole("option", { name: /Dune/ });
    expect(within(option).getByText("3 of 5 available")).toBeInTheDocument();
    expect(within(option).getByText("Frank Herbert")).toBeInTheDocument();
    await user.click(option);

    // Book search is server-side and restricted to available books.
    expect(
      callsTo(fetchMock, "GET", "/api/books").some(([url]) =>
        String(url).includes("availability=available"),
      ),
    ).toBe(true);

    await user.click(screen.getByRole("button", { name: "Issue book" }));
    expect(await screen.findByText("Book issued")).toBeInTheDocument();
    expect(JSON.parse(String(callsTo(fetchMock, "POST", "/api/loans")[0]?.[1]?.body))).toEqual({
      memberId: 7,
      bookId: 42,
    });
    expect(screen.getByText("Jan 15, 2027")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Issue another" })).toBeInTheDocument();
    // The footer button plus the dialog's own corner close button.
    expect(screen.getAllByRole("button", { name: "Close" })).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "Issue another" }));
    expect(screen.getByRole("combobox", { name: "Book" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Issue book" })).toBeDisabled();
  });

  it("lists books held for the member first, even when nothing else is available", async () => {
    stubFetch(
      membersRoute,
      booksRoute([]),
      lookupRoute({
        readyReservations: [
          reservation({ status: "READY", expiresAt: "2027-01-02T10:00:00.000Z" }),
        ],
      }),
    );
    const user = userEvent.setup();
    renderDialog();

    await chooseMember(user);
    await openBooks(user);
    const held = await screen.findByRole("option", { name: /Dune/ });
    expect(within(held).getByText("Held for member")).toBeInTheDocument();
    expect(within(held).getByText("Ready for pickup")).toBeInTheDocument();
  });

  it("blocks the book step with the business-rule message when the member owes fines", async () => {
    stubFetch(membersRoute, booksRoute(), lookupRoute({ unpaidFinesTotal: "7.50" }));
    const user = userEvent.setup();
    renderDialog();

    await chooseMember(user);
    expect(await screen.findByText(/unpaid fines of 7\.50/)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Book" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Issue book" })).toBeDisabled();
  });

  it("shows a server refusal inside the dialog and offers to reserve when no copy is left", async () => {
    const fetchMock = stubFetch(
      membersRoute,
      booksRoute(),
      lookupRoute(),
      (url, init) =>
        url.pathname === "/api/loans" && init?.method === "POST"
          ? apiError(409, "NO_COPY_AVAILABLE", "No copy of this book is available.", {
              canReserve: true,
            })
          : undefined,
      (url, init) =>
        url.pathname === "/api/reservations" && init?.method === "POST"
          ? json(reservation(), 201)
          : undefined,
    );
    const user = userEvent.setup();
    renderDialog();

    await chooseMember(user);
    await openBooks(user);
    await user.click(await screen.findByRole("option", { name: /Dune/ }));
    await user.click(screen.getByRole("button", { name: "Issue book" }));

    expect(await screen.findByText("No copy is available")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reserve for this member" }));
    await screen.findByText("Reserved for the member. Queue position: 2.");
    expect(
      JSON.parse(String(callsTo(fetchMock, "POST", "/api/reservations")[0]?.[1]?.body)),
    ).toEqual({ bookId: 42, memberId: 7 });
  });

  it("shows other refusals as a translated alert", async () => {
    stubFetch(membersRoute, booksRoute(), lookupRoute(), (url, init) =>
      url.pathname === "/api/loans" && init?.method === "POST"
        ? apiError(409, "LOAN_LIMIT_REACHED", "The member has reached the loan limit.", { max: 5 })
        : undefined,
    );
    const user = userEvent.setup();
    renderDialog();

    await chooseMember(user);
    await openBooks(user);
    await user.click(await screen.findByRole("option", { name: /Dune/ }));
    await user.click(screen.getByRole("button", { name: "Issue book" }));
    expect(await screen.findByText("The member has reached the loan limit.")).toBeInTheDocument();
  });

  describe("member context (member preset)", () => {
    it("has no member field, shows the member read-only and issues with the preset id", async () => {
      const fetchMock = stubFetch(booksRoute(), lookupRoute(), (url, init) =>
        url.pathname === "/api/loans" && init?.method === "POST"
          ? json(loan({ dueDate: "2027-01-15" }), 201)
          : undefined,
      );
      const user = userEvent.setup();
      renderForMember(7);

      expect(screen.queryByRole("combobox", { name: "Member" })).not.toBeInTheDocument();
      expect(await screen.findByText("Mona Member")).toBeInTheDocument();
      expect(await screen.findByText("1 of 5")).toBeInTheDocument();
      expect(callsTo(fetchMock, "GET", "/api/members/lookup")[0]?.[0]).toContain("q=7");
      // The member list is never fetched: there is nothing to pick.
      expect(callsTo(fetchMock, "GET", "/api/members")).toHaveLength(0);

      await openBooks(user);
      await user.click(await screen.findByRole("option", { name: /Dune/ }));
      await user.click(screen.getByRole("button", { name: "Issue book" }));
      expect(await screen.findByText("Book issued")).toBeInTheDocument();
      expect(JSON.parse(String(callsTo(fetchMock, "POST", "/api/loans")[0]?.[1]?.body))).toEqual({
        memberId: 7,
        bookId: 42,
      });
    });

    it("explains the block and keeps the book field disabled for a member who cannot borrow", async () => {
      stubFetch(booksRoute(), lookupRoute({ activeLoans: 5 }));
      renderForMember(7);
      expect(await screen.findByText(/already has 5 of 5 active loans/)).toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: "Book" })).toBeDisabled();
    });
  });
});
