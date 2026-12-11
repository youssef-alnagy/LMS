import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import {
  callsTo,
  json,
  paginated,
  reservation,
  stubFetch,
  withQueryClient,
} from "@/features/loans/test-fixtures";
import { StaffReservationsTable } from "./staff-reservations-table";

const nav = vi.hoisted(() => ({ search: "", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace }),
  usePathname: () => "/en/staff/reservations",
  useSearchParams: () => new URLSearchParams(nav.search),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

beforeEach(() => {
  installDomPolyfills();
  nav.search = "";
  nav.replace.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("StaffReservationsTable", () => {
  it("opens on the READY holds, filters to Waiting, and offers no cancel action (FR-31)", async () => {
    const fetchMock = stubFetch((url) =>
      url.pathname === "/api/reservations"
        ? json(
            paginated([
              url.searchParams.get("status") === "PENDING"
                ? reservation({ id: 2, member: { id: 8, fullName: "Wes Waiting" } })
                : reservation({
                    id: 1,
                    status: "READY",
                    queuePosition: null,
                    expiresAt: "2026-12-20T10:00:00.000Z",
                  }),
            ]),
          )
        : undefined,
    );
    const user = userEvent.setup();
    renderWithIntl(withQueryClient(<StaffReservationsTable />));

    expect(await screen.findByText("Ready for pickup", { selector: "span" })).toBeInTheDocument();
    expect(callsTo(fetchMock, "GET", "/api/reservations")[0]?.[0]).toContain("status=READY");
    expect(screen.queryByRole("button", { name: /cancel/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Row actions" })).not.toBeInTheDocument();

    // The status filter lives in the Filters panel and defaults to READY.
    await user.click(screen.getByRole("button", { name: /^Filters/ }));
    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(await screen.findByRole("option", { name: "Waiting" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/en/staff/reservations?status=PENDING", { scroll: false });
  });

  it("shows the waiting queue when the URL asks for PENDING", async () => {
    nav.search = "status=PENDING";
    const fetchMock = stubFetch((url) =>
      url.pathname === "/api/reservations"
        ? json(paginated([reservation({ id: 2, member: { id: 8, fullName: "Wes Waiting" } })]))
        : undefined,
    );
    renderWithIntl(withQueryClient(<StaffReservationsTable />));
    expect(await screen.findByText("Wes Waiting")).toBeInTheDocument();
    expect(screen.getByText("#2")).toBeInTheDocument();
    expect(callsTo(fetchMock, "GET", "/api/reservations")[0]?.[0]).toContain("status=PENDING");
  });
});
