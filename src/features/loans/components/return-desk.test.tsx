import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { ConfirmDialogHost } from "@/components/ui/confirm-dialog";
import { Toaster } from "@/components/ui/toast";
import {
  apiError,
  callsTo,
  json,
  loan,
  reservation,
  stubFetch,
  withQueryClient,
} from "../test-fixtures";
import { ReturnDesk } from "./return-desk";

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const fine = {
  id: 5,
  loanId: 101,
  member: { id: 7, fullName: "Mona Member" },
  book: { id: 42, title: "Dune" },
  amount: "7.50",
  reason: "Returned 3 days late",
  status: "UNPAID",
  createdAt: "2027-01-18T10:00:00.000Z",
  paidAt: null,
  waivedAt: null,
  waiverReason: null,
};

function renderDesk() {
  return renderWithIntl(
    withQueryClient(
      <>
        <ReturnDesk />
        <ConfirmDialogHost />
        <Toaster />
      </>,
    ),
  );
}

beforeEach(() => installDomPolyfills());
afterEach(() => vi.unstubAllGlobals());

describe("ReturnDesk", () => {
  it("finds the loan, asks for confirmation, and shows the fine from the return result", async () => {
    const returned = loan({ status: "RETURNED", returnDate: "2027-01-18", isOverdue: false });
    const fetchMock = stubFetch(
      (url) =>
        url.pathname === "/api/loans/active-lookup"
          ? json([loan({ isOverdue: true, status: "OVERDUE" })])
          : undefined,
      (url, init) =>
        url.pathname === "/api/loans/101/return" && init?.method === "POST"
          ? json({ loan: returned, fine, heldForReservation: null })
          : undefined,
    );
    const user = userEvent.setup();
    renderDesk();

    await user.type(screen.getByLabelText(/ISBN or loan number/), "9780306406157{Enter}");
    // The single match opens the confirmation straight away.
    expect(await screen.findByText("Return this book?")).toBeInTheDocument();
    expect(callsTo(fetchMock, "POST", "/api/loans/101/return")).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Return book" }));

    expect(await screen.findByText("Book returned")).toBeInTheDocument();
    expect(screen.getByText("7.50 EGP")).toBeInTheDocument();
    expect(screen.getByText("Returned 3 days late", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByText("The copy is back on the shelf.")).toBeInTheDocument();
  });

  it("shows who the copy is held for when the return fulfils a reservation", async () => {
    stubFetch(
      (url) => (url.pathname === "/api/loans/active-lookup" ? json([loan()]) : undefined),
      (url, init) =>
        url.pathname === "/api/loans/101/return" && init?.method === "POST"
          ? json({
              loan: loan({ status: "RETURNED", returnDate: "2027-01-10" }),
              fine: null,
              heldForReservation: reservation({
                status: "READY",
                member: { id: 9, fullName: "Hana Holder" },
                expiresAt: "2027-01-13T12:00:00.000Z",
                queuePosition: null,
              }),
            })
          : undefined,
    );
    const user = userEvent.setup();
    renderDesk();
    await user.type(screen.getByLabelText(/ISBN or loan number/), "101{Enter}");
    await user.click(await screen.findByRole("button", { name: "Return book" }));

    expect(await screen.findByText(/Held for reservation: Hana Holder until/)).toBeInTheDocument();
    expect(screen.getByText("No fine was charged.")).toBeInTheDocument();
  });

  it("lets staff pick one of several active loans of the same ISBN", async () => {
    stubFetch((url) =>
      url.pathname === "/api/loans/active-lookup"
        ? json([
            loan({ id: 101, member: { id: 7, fullName: "Mona Member" } }),
            loan({
              id: 102,
              member: { id: 8, fullName: "Omar Overdue" },
              isOverdue: true,
              status: "OVERDUE",
            }),
          ])
        : undefined,
    );
    const user = userEvent.setup();
    renderDesk();
    await user.type(screen.getByLabelText(/ISBN or loan number/), "9780306406157{Enter}");

    expect(await screen.findByText("Choose the loan to return")).toBeInTheDocument();
    expect(screen.getByText("Mona Member")).toBeInTheDocument();
    expect(screen.getByText("Omar Overdue")).toBeInTheDocument();
    expect(screen.getByText("Overdue", { selector: "span" })).toBeInTheDocument();
    // No confirmation until a loan is chosen.
    expect(screen.queryByText("Return this book?")).not.toBeInTheDocument();
  });

  it("shows the server message when there is no active loan", async () => {
    stubFetch((url) =>
      url.pathname === "/api/loans/active-lookup"
        ? apiError(404, "NO_ACTIVE_LOAN", "No active loan found.")
        : undefined,
    );
    const user = userEvent.setup();
    renderDesk();
    await user.type(screen.getByLabelText(/ISBN or loan number/), "555{Enter}");
    expect(await screen.findByText("No active loan found.")).toBeInTheDocument();
  });
});
