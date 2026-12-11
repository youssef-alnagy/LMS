import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { ConfirmDialogHost } from "@/components/ui/confirm-dialog";
import { Toaster } from "@/components/ui/toast";
import {
  apiError,
  callsTo,
  json,
  loan,
  MEMBER,
  paginated,
  reservation,
  stubFetch,
  withQueryClient,
  type Route,
} from "../../test-fixtures";
import { ReturnDialog } from "./return-dialog";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

beforeAll(installDomPolyfills);
beforeEach(() => vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-11T10:00:00Z") }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const memberItem = { ...MEMBER, activeLoans: 2, unpaidFinesTotal: "0.00" };
const late = loan({
  id: 101,
  dueDate: "2026-12-04",
  issueDate: "2026-11-20",
  isOverdue: true,
  status: "OVERDUE",
});
const onTime = loan({
  id: 102,
  book: { id: 43, title: "Emma", isbn: "9780141439587" },
  dueDate: "2026-12-30",
  issueDate: "2026-12-09",
});
const fine = {
  id: 5,
  loanId: 101,
  member: { id: 7, fullName: "Mona Member" },
  book: { id: 42, title: "Dune" },
  amount: "3.50",
  reason: "Returned 7 days late",
  status: "UNPAID",
  createdAt: "2026-12-11T10:00:00.000Z",
  paidAt: null,
  waivedAt: null,
  waiverReason: null,
};

const membersRoute: Route = (url) =>
  url.pathname === "/api/members" ? json(paginated([memberItem])) : undefined;

function loansRoute(initial: unknown[]): Route {
  let rows = initial;
  return (url, init) => {
    if (url.pathname === "/api/members/7/loans") return json(paginated(rows));
    if (url.pathname === "/api/loans/101/return" && init?.method === "POST") {
      rows = rows.filter((row) => (row as { id: number }).id !== 101);
      return json({
        loan: { ...late, status: "RETURNED", returnDate: "2026-12-11" },
        fine,
        heldForReservation: null,
      });
    }
    return undefined;
  };
}

function renderDialog() {
  return renderWithIntl(
    withQueryClient(
      <>
        <ReturnDialog open onOpenChange={() => {}} />
        <ConfirmDialogHost />
        <Toaster />
      </>,
    ),
  );
}

function renderForMember(memberId: number) {
  return renderWithIntl(
    withQueryClient(
      <>
        <ReturnDialog open memberId={memberId} onOpenChange={() => {}} />
        <ConfirmDialogHost />
        <Toaster />
      </>,
    ),
  );
}

const memberDetailsRoute: Route = (url) =>
  url.pathname === "/api/members/7"
    ? json({
        ...MEMBER,
        activeLoans: 2,
        unpaidFinesTotal: "0.00",
        pendingReservations: 0,
        readyReservations: 0,
      })
    : undefined;

async function chooseMember(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("combobox", { name: "Member" }));
  await user.click(await screen.findByRole("option", { name: /Mona Member/ }));
}

async function openRowMenu(user: ReturnType<typeof userEvent.setup>, title: string) {
  const row = (await screen.findByText(title)).closest("tr");
  if (!row) throw new Error("row not found");
  await user.click(within(row).getByRole("button", { name: `Return book: ${title}` }));
}

describe("ReturnDialog", () => {
  it("asks for a member first and then lists their current loans with the days overdue", async () => {
    const fetchMock = stubFetch(membersRoute, loansRoute([late, onTime]));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderDialog();

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    await chooseMember(user);

    const table = await screen.findByRole("table", {
      name: "Books currently borrowed by the member",
    });
    expect(await within(table).findByText("Dune")).toBeInTheDocument();
    expect(within(table).getByText("Emma")).toBeInTheDocument();
    // 2026-12-04 -> 2026-12-11 is 7 days late.
    expect(within(table).getAllByText("7 days overdue").length).toBeGreaterThan(0);
    expect(within(table).getAllByText("Overdue").length).toBeGreaterThan(0);
    const request = String(callsTo(fetchMock, "GET", "/api/members/7/loans")[0]?.[0]);
    expect(request).toContain("scope=current");
  });

  it("shows an empty state when the member has nothing on loan", async () => {
    stubFetch(membersRoute, loansRoute([]));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderDialog();
    await chooseMember(user);
    expect(await screen.findByText("No books on loan")).toBeInTheDocument();
  });

  it("confirms with the loan details, returns it and shows the fine", async () => {
    const fetchMock = stubFetch(membersRoute, loansRoute([late, onTime]));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderDialog();
    await chooseMember(user);
    await openRowMenu(user, "Dune");

    expect(await screen.findByText("Return this book?")).toBeInTheDocument();
    expect(screen.getByText("Overdue by 7 days")).toBeInTheDocument();
    expect(screen.getByText(/A fine will be calculated by the library policy/)).toBeInTheDocument();
    expect(screen.getByText("Mona Member")).toBeInTheDocument();
    expect(callsTo(fetchMock, "POST", "/api/loans/101/return")).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "Return book" }));
    expect(await screen.findByText("Book returned")).toBeInTheDocument();
    expect(callsTo(fetchMock, "POST", "/api/loans/101/return")).toHaveLength(1);
    expect(screen.getByText("Fine created")).toBeInTheDocument();
    expect(screen.getByText("3.50 EGP")).toBeInTheDocument();
    // Once as the timing line, once as the fine reason from the server.
    expect(screen.getAllByText("Returned 7 days late")).toHaveLength(2);

    // Back to the list: the returned loan is gone after the refresh.
    await user.click(screen.getByRole("button", { name: "Return another" }));
    await waitFor(() => expect(screen.queryByText("Dune")).not.toBeInTheDocument());
    expect(screen.getByText("Emma")).toBeInTheDocument();
  });

  it("mentions a copy held for the next reserved member", async () => {
    stubFetch(membersRoute, (url, init) => {
      if (url.pathname === "/api/members/7/loans") return json(paginated([late]));
      if (url.pathname === "/api/loans/101/return" && init?.method === "POST") {
        return json({
          loan: { ...late, status: "RETURNED", returnDate: "2026-12-11" },
          fine: null,
          heldForReservation: reservation({
            status: "READY",
            member: { id: 8, fullName: "Omar Reader" },
            expiresAt: "2026-12-13T10:00:00.000Z",
          }),
        });
      }
      return undefined;
    });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderDialog();
    await chooseMember(user);
    await openRowMenu(user, "Dune");
    await user.click(await screen.findByRole("button", { name: "Return book" }));
    expect(await screen.findByText(/Held for reservation: Omar Reader/)).toBeInTheDocument();
    expect(screen.getByText("No fine was charged.")).toBeInTheDocument();
  });

  it("shows a refused return as a toast and keeps the table", async () => {
    stubFetch(membersRoute, (url, init) => {
      if (url.pathname === "/api/members/7/loans") return json(paginated([late]));
      if (url.pathname === "/api/loans/101/return" && init?.method === "POST") {
        return apiError(409, "LOAN_ALREADY_RETURNED", "This loan has already been returned.");
      }
      return undefined;
    });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderDialog();
    await chooseMember(user);
    await openRowMenu(user, "Dune");
    await user.click(await screen.findByRole("button", { name: "Return book" }));
    expect(await screen.findByText("This loan has already been returned.")).toBeInTheDocument();
    expect(await screen.findByRole("table")).toBeInTheDocument();
  });

  describe("member context (member preset)", () => {
    it("has no member field, lists only that member's loans and returns one", async () => {
      const fetchMock = stubFetch(memberDetailsRoute, loansRoute([late, onTime]));
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      renderForMember(7);

      expect(screen.queryByRole("combobox", { name: "Member" })).not.toBeInTheDocument();
      expect(await screen.findByText("Mona Member")).toBeInTheDocument();
      const table = await screen.findByRole("table", {
        name: "Books currently borrowed by the member",
      });
      expect(await within(table).findByText("Dune")).toBeInTheDocument();
      expect(callsTo(fetchMock, "GET", "/api/members")).toHaveLength(0);

      await openRowMenu(user, "Dune");
      await user.click(await screen.findByRole("button", { name: "Return book" }));
      expect(await screen.findByText("Book returned")).toBeInTheDocument();
      expect(callsTo(fetchMock, "POST", "/api/loans/101/return")).toHaveLength(1);
      expect(screen.getByText("Fine created")).toBeInTheDocument();
    });
  });
});
