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

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/en/staff/reservations",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

beforeEach(() => installDomPolyfills());
afterEach(() => vi.unstubAllGlobals());

describe("StaffReservationsTable", () => {
  it("opens on the READY holds, has a Waiting view, and offers no cancel action (FR-31)", async () => {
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

    await user.click(screen.getByRole("tab", { name: "Waiting" }));
    expect(await screen.findByText("Wes Waiting")).toBeInTheDocument();
    expect(screen.getByText("#2")).toBeInTheDocument();
  });
});
