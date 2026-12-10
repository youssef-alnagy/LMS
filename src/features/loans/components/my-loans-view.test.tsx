import { screen, within } from "@testing-library/react";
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
  paginated,
  stubFetch,
  withQueryClient,
} from "../test-fixtures";
import { MyLoansView } from "./my-loans-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/en/my/loans",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

function renderView() {
  return renderWithIntl(
    withQueryClient(
      <>
        <MyLoansView />
        <ConfirmDialogHost />
        <Toaster />
      </>,
    ),
  );
}

beforeEach(() => installDomPolyfills());
afterEach(() => vi.unstubAllGlobals());

describe("MyLoansView", () => {
  it("lists current loans with due date and an overdue badge", async () => {
    stubFetch((url) =>
      url.pathname === "/api/me/loans"
        ? json(paginated([loan({ isOverdue: true, status: "OVERDUE", renewalCount: 1 })]))
        : undefined,
    );
    renderView();
    expect(await screen.findByText("Dune")).toBeInTheDocument();
    expect(screen.getByText("Jan 15, 2027")).toBeInTheDocument();
    expect(screen.getByText("Overdue", { selector: "span" })).toBeInTheDocument();
  });

  it("asks for confirmation before renewing, and does nothing when cancelled", async () => {
    const fetchMock = stubFetch((url) =>
      url.pathname === "/api/me/loans" ? json(paginated([loan()])) : undefined,
    );
    const user = userEvent.setup();
    renderView();
    await user.click(await screen.findByRole("button", { name: "Renew" }));
    expect(await screen.findByText("Renew this loan?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(callsTo(fetchMock, "POST", "/api/loans/101/renew")).toHaveLength(0);
  });

  it("renews after confirmation and shows the new due date", async () => {
    stubFetch(
      (url) => (url.pathname === "/api/me/loans" ? json(paginated([loan()])) : undefined),
      (url, init) =>
        url.pathname === "/api/loans/101/renew" && init?.method === "POST"
          ? json(loan({ dueDate: "2027-02-12", renewalCount: 1 }))
          : undefined,
    );
    const user = userEvent.setup();
    renderView();
    await user.click(await screen.findByRole("button", { name: "Renew" }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Renew" }),
    );
    expect(
      await screen.findByText("Renewed. The new due date is Feb 12, 2027."),
    ).toBeInTheDocument();
  });

  it("shows the server's refusal message when renewing is not allowed", async () => {
    stubFetch(
      (url) => (url.pathname === "/api/me/loans" ? json(paginated([loan()])) : undefined),
      (url, init) =>
        url.pathname === "/api/loans/101/renew" && init?.method === "POST"
          ? apiError(409, "BOOK_RESERVED_BY_OTHER", "Another member has reserved this book.")
          : undefined,
    );
    const user = userEvent.setup();
    renderView();
    await user.click(await screen.findByRole("button", { name: "Renew" }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Renew" }),
    );
    expect(await screen.findByText("Another member has reserved this book.")).toBeInTheDocument();
  });
});
