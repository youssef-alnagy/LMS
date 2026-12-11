import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { ConfirmDialogHost } from "@/components/ui/confirm-dialog";
import { Toaster } from "@/components/ui/toast";
import type { UserRole } from "@/enums";
import { callsTo, json, paginated, stubFetch, withQueryClient } from "@/features/loans/test-fixtures";
import { fine } from "../test-fixtures";
import { StaffFinesTable } from "./staff-fines-table";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/en/staff/fines",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

function renderTable(role: UserRole) {
  return renderWithIntl(
    withQueryClient(
      <>
        <StaffFinesTable role={role} />
        <ConfirmDialogHost />
        <Toaster />
      </>,
    ),
  );
}

function routes() {
  return stubFetch(
    (url) => (url.pathname === "/api/fines" ? json(paginated([fine()])) : undefined),
    (url, init) =>
      url.pathname === "/api/fines/5/pay" && init?.method === "POST"
        ? json(fine({ status: "PAID", paidAt: "2026-12-11T09:00:00.000Z" }))
        : undefined,
    (url, init) =>
      url.pathname === "/api/fines/5/waive" && init?.method === "POST"
        ? json(fine({ status: "WAIVED", waivedAt: "2026-12-11T09:00:00.000Z", waiverReason: "Hardship" }))
        : undefined,
  );
}

beforeEach(() => installDomPolyfills());
afterEach(() => vi.unstubAllGlobals());

describe("StaffFinesTable", () => {
  it("opens on the unpaid fines and shows the member link, book and amount", async () => {
    const fetchMock = routes();
    renderTable("LIBRARIAN" as UserRole);
    expect(await screen.findByText("Dune")).toBeInTheDocument();
    expect(screen.getByText("12.00 EGP")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mona Member" })).toHaveAttribute("href", "/staff/members/7");
    expect(callsTo(fetchMock, "GET", "/api/fines")[0]?.[0]).toContain("status=UNPAID");
  });

  it("hides Waive from a Librarian", async () => {
    routes();
    const user = userEvent.setup();
    renderTable("LIBRARIAN" as UserRole);
    await user.click(await screen.findByRole("button", { name: "Row actions" }));
    expect(await screen.findByRole("menuitem", { name: "Record payment" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Waive fine" })).not.toBeInTheDocument();
  });

  it("offers Waive to an Admin", async () => {
    routes();
    const user = userEvent.setup();
    renderTable("ADMIN" as UserRole);
    await user.click(await screen.findByRole("button", { name: "Row actions" }));
    expect(await screen.findByRole("menuitem", { name: "Waive fine" })).toBeInTheDocument();
  });

  it("asks for confirmation showing the amount, then POSTs the payment", async () => {
    const fetchMock = routes();
    const user = userEvent.setup();
    renderTable("LIBRARIAN" as UserRole);
    await user.click(await screen.findByRole("button", { name: "Row actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "Record payment" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/12\.00 EGP/)).toBeInTheDocument();
    expect(callsTo(fetchMock, "POST", "/api/fines/5/pay")).toHaveLength(0);

    await user.click(within(dialog).getByRole("button", { name: "Record payment" }));
    await waitFor(() => expect(callsTo(fetchMock, "POST", "/api/fines/5/pay")).toHaveLength(1));
    expect(await screen.findByText("Payment of 12.00 EGP recorded.")).toBeInTheDocument();
  });

  it("does not pay when the confirmation is cancelled", async () => {
    const fetchMock = routes();
    const user = userEvent.setup();
    renderTable("LIBRARIAN" as UserRole);
    await user.click(await screen.findByRole("button", { name: "Row actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "Record payment" }));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
    expect(callsTo(fetchMock, "POST", "/api/fines/5/pay")).toHaveLength(0);
  });

  it("requires a reason of at least 3 characters before waiving, then confirms and sends it", async () => {
    const fetchMock = routes();
    const user = userEvent.setup();
    renderTable("ADMIN" as UserRole);
    await user.click(await screen.findByRole("button", { name: "Row actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "Waive fine" }));

    const dialog = await screen.findByRole("dialog");
    const reason = within(dialog).getByRole("textbox", { name: /Reason/ });
    await user.type(reason, "ab");
    await user.click(within(dialog).getByRole("button", { name: "Waive fine" }));
    expect(await within(dialog).findByText(/at least 3/i)).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(callsTo(fetchMock, "POST", "/api/fines/5/waive")).toHaveLength(0);

    await user.clear(reason);
    await user.type(reason, "Student hardship");
    await user.click(within(dialog).getByRole("button", { name: "Waive fine" }));
    const confirm = await screen.findByRole("alertdialog");
    await user.click(within(confirm).getByRole("button", { name: "Waive fine" }));

    await waitFor(() => expect(callsTo(fetchMock, "POST", "/api/fines/5/waive")).toHaveLength(1));
    const [, init] = callsTo(fetchMock, "POST", "/api/fines/5/waive")[0] ?? [];
    expect(JSON.parse(String(init?.body))).toEqual({ reason: "Student hardship" });
    expect(await screen.findByText("The fine was waived.")).toBeInTheDocument();
  });
});
