import { screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { json, stubFetch, withQueryClient } from "@/features/loans/test-fixtures";
import { fine } from "../test-fixtures";
import { MyFinesView } from "./my-fines-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/en/my/fines",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

function mineResponse(unpaidTotal: string, data = [fine()]) {
  return json({ data, total: data.length, page: 1, limit: 20, totalPages: 1, unpaidTotal });
}

beforeEach(() => installDomPolyfills());
afterEach(() => vi.unstubAllGlobals());

describe("MyFinesView", () => {
  it("shows the unpaid total with the borrowing warning and no row actions", async () => {
    stubFetch((url) => (url.pathname === "/api/me/fines" ? mineResponse("12.50") : undefined));
    renderWithIntl(withQueryClient(<MyFinesView />));

    expect(await screen.findByTestId("unpaid-total")).toHaveTextContent("12.50 EGP");
    expect(screen.getByText(/cannot borrow or reserve books/)).toBeInTheDocument();
    expect(await screen.findByText("Returned 6 days late")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Row actions" })).not.toBeInTheDocument();
  });

  it("says there is nothing to pay when the unpaid total is zero", async () => {
    stubFetch((url) => (url.pathname === "/api/me/fines" ? mineResponse("0.00", []) : undefined));
    renderWithIntl(withQueryClient(<MyFinesView />));

    expect(await screen.findByText("You have no unpaid fines.")).toBeInTheDocument();
    expect(screen.queryByText(/cannot borrow or reserve books/)).not.toBeInTheDocument();
    expect(await screen.findByText("No fines")).toBeInTheDocument();
  });
});
