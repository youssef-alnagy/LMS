import { screen, waitFor } from "@testing-library/react";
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
  lookupResult,
  reservation,
  stubFetch,
  withQueryClient,
} from "../test-fixtures";
import { IssueDesk } from "./issue-desk";

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const ISBN = "9780306406157";
const book = {
  id: 42,
  title: "Dune",
  isbn: ISBN,
  authors: [],
  category: { id: 1, name: "Fiction" },
  language: "en",
  publicationYear: 1965,
  availableCopies: 2,
  totalCopies: 3,
  isAvailable: true,
  archived: false,
  publisher: null,
  description: null,
  queueLength: 0,
};

function renderDesk() {
  return renderWithIntl(
    withQueryClient(
      <>
        <IssueDesk />
        <ConfirmDialogHost />
        <Toaster />
      </>,
    ),
  );
}

async function findMember(user: ReturnType<typeof userEvent.setup>, query = "7") {
  await user.type(screen.getByLabelText(/Member ID or email/), `${query}{Enter}`);
  await screen.findByText("Mona Member");
}

async function chooseBook(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/^ISBN/), `${ISBN}{Enter}`);
  await screen.findByRole("button", { name: "Issue book" });
}

beforeEach(() => installDomPolyfills());
afterEach(() => vi.unstubAllGlobals());

describe("IssueDesk", () => {
  it("looks up the member, previews the book, issues it and shows a receipt with the due date", async () => {
    const fetchMock = stubFetch(
      (url) => (url.pathname === "/api/members/lookup" ? json(lookupResult()) : undefined),
      (url) => (url.pathname === `/api/books/by-isbn/${ISBN}` ? json(book) : undefined),
      (url, init) =>
        url.pathname === "/api/loans" && init?.method === "POST" ? json(loan(), 201) : undefined,
    );
    const user = userEvent.setup();
    renderDesk();

    await findMember(user);
    expect(screen.getByText("1 of 5")).toBeInTheDocument();
    await chooseBook(user);
    expect(screen.getByText("Dune")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Issue book" }));
    expect(await screen.findByText("Book issued")).toBeInTheDocument();
    expect(screen.getByText("Jan 15, 2027")).toBeInTheDocument();
    expect(screen.getByText("101")).toBeInTheDocument();

    const [post] = callsTo(fetchMock, "POST", "/api/loans");
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ memberId: 7, isbn: ISBN });

    // "Issue another" keeps the member and returns to the ISBN step.
    await user.click(screen.getByRole("button", { name: "Issue another" }));
    expect(await screen.findByLabelText(/^ISBN/)).toBeInTheDocument();
    expect(screen.getByText("Mona Member")).toBeInTheDocument();
  });

  it("offers to reserve for the member on NO_COPY_AVAILABLE and posts the reservation with memberId", async () => {
    const fetchMock = stubFetch(
      (url) => (url.pathname === "/api/members/lookup" ? json(lookupResult()) : undefined),
      (url) =>
        url.pathname === `/api/books/by-isbn/${ISBN}`
          ? json({ ...book, availableCopies: 0, isAvailable: false })
          : undefined,
      (url, init) =>
        url.pathname === "/api/loans" && init?.method === "POST"
          ? apiError(409, "NO_COPY_AVAILABLE", "No copy is available.", { canReserve: true })
          : undefined,
      (url, init) =>
        url.pathname === "/api/reservations" && init?.method === "POST"
          ? json(reservation({ queuePosition: 3 }), 201)
          : undefined,
    );
    const user = userEvent.setup();
    renderDesk();

    await findMember(user);
    await chooseBook(user);
    await user.click(screen.getByRole("button", { name: "Issue book" }));

    const reserve = await screen.findByRole("button", { name: "Reserve for this member" });
    await user.click(reserve);

    expect(
      await screen.findByText("Reserved for the member. Queue position: 3."),
    ).toBeInTheDocument();
    const [post] = callsTo(fetchMock, "POST", "/api/reservations");
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ bookId: 42, memberId: 7 });
    // Back on the ISBN step with the member still selected.
    await waitFor(() => expect(screen.getByLabelText(/^ISBN/)).toBeInTheDocument());
  });

  it("shows server refusals after submit", async () => {
    stubFetch(
      (url) => (url.pathname === "/api/members/lookup" ? json(lookupResult()) : undefined),
      (url) => (url.pathname === `/api/books/by-isbn/${ISBN}` ? json(book) : undefined),
      (url, init) =>
        url.pathname === "/api/loans" && init?.method === "POST"
          ? apiError(409, "LOAN_LIMIT_REACHED", "Loan limit reached (5).")
          : undefined,
    );
    const user = userEvent.setup();
    renderDesk();
    await findMember(user);
    await chooseBook(user);
    await user.click(screen.getByRole("button", { name: "Issue book" }));
    expect(await screen.findByText("Loan limit reached (5).")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reserve for this member" }),
    ).not.toBeInTheDocument();
  });

  it("blocks issuing before submit when the member has unpaid fines and lists ready holds", async () => {
    stubFetch((url) =>
      url.pathname === "/api/members/lookup"
        ? json(
            lookupResult({
              unpaidFinesTotal: "12.50",
              readyReservations: [
                reservation({
                  status: "READY",
                  queuePosition: null,
                  expiresAt: "2026-12-20T10:00:00.000Z",
                }),
              ],
            }),
          )
        : undefined,
    );
    const user = userEvent.setup();
    renderDesk();
    await findMember(user);

    expect(screen.getByText(/unpaid fines of 12\.50 EGP/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^ISBN/)).not.toBeInTheDocument();
    expect(screen.getByText("Ready for pickup")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Issue this book" })).toBeDisabled();
  });

  it("shows the server message when the member is not found", async () => {
    stubFetch((url) =>
      url.pathname === "/api/members/lookup"
        ? apiError(404, "MEMBER_NOT_FOUND", "Member not found.")
        : undefined,
    );
    const user = userEvent.setup();
    renderDesk();
    await user.type(screen.getByLabelText(/Member ID or email/), "999{Enter}");
    expect(await screen.findByText("Member not found.")).toBeInTheDocument();
  });
});
