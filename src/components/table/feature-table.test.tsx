import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { callsTo, json, paginated, stubFetch, withQueryClient } from "@/features/loans/test-fixtures";
import { endpoint } from "@/lib/api-client";
import type { PaginatedResponse } from "@/types/api";
import { FeatureTable } from "./feature-table";
import { LocalTable } from "./local-table";

const nav = vi.hoisted(() => ({ search: "", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace }),
  usePathname: () => "/en/things",
  useSearchParams: () => new URLSearchParams(nav.search),
}));

interface Thing {
  id: number;
  name: string;
}
const thingsApi = endpoint<{ query: { status?: string }; response: PaginatedResponse<Thing> }>("GET", "/things");
const columns = [{ key: "name", header: "Name" }];

function renderTable() {
  return renderWithIntl(
    withQueryClient(
      <FeatureTable<Thing>
        endpoint={thingsApi}
        rowKey={(thing) => thing.id}
        columns={columns}
        filters={[
          {
            key: "status",
            label: "Status",
            defaultValue: "OPEN",
            options: [
              { value: "OPEN", label: "Open" },
              { value: "DONE", label: "Done" },
            ],
          },
          { key: "mine", label: "Only mine", type: "toggle" },
        ]}
      />,
    ),
  );
}

const routes = () => stubFetch((url) => (url.pathname === "/api/things" ? json(paginated([{ id: 1, name: "Alpha" }])) : undefined));

beforeEach(() => {
  installDomPolyfills();
  nav.search = "";
  nav.replace.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("FeatureTable filters", () => {
  it("keeps filters behind the Filters button and applies a filter's default value", async () => {
    const fetchMock = routes();
    renderTable();
    expect(await screen.findByText("Alpha")).toBeInTheDocument();
    expect(callsTo(fetchMock, "GET", "/api/things")[0]?.[0]).toContain("status=OPEN");

    const button = screen.getByRole("button", { name: /^Filters/ });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("combobox", { name: "Status" })).not.toBeInTheDocument();
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent("Open");
  });

  it("remembers an explicit All as an empty URL value and does not send it", async () => {
    nav.search = "status=";
    const fetchMock = routes();
    renderTable();
    await screen.findByText("Alpha");
    const url = new URL(String(callsTo(fetchMock, "GET", "/api/things")[0]![0]), "http://localhost");
    expect(url.searchParams.has("status")).toBe(false);
  });

  it("writes picked values to the URL, dropping the ones that equal the default", async () => {
    routes();
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("Alpha");
    await user.click(screen.getByRole("button", { name: /^Filters/ }));

    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(await screen.findByRole("option", { name: "Done" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/en/things?status=DONE", { scroll: false });

    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(await screen.findByRole("option", { name: "All" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/en/things?status=", { scroll: false });

    await user.click(screen.getByRole("checkbox", { name: "Only mine" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/en/things?mine=true", { scroll: false });
  });
});

describe("LocalTable", () => {
  const rows = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, name: `Row ${i + 1}` }));

  it("pages in memory with the shared pagination and passes the overall index to cells", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <LocalTable
        data={rows}
        rowKey={(row) => row.id}
        columns={[
          { key: "rank", header: "#", cell: (_row, index) => String(index + 1) },
          { key: "name", header: "Name" },
        ]}
      />,
    );
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(11);
    expect(screen.getByText("Showing 1–10 of 25")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("Row 11")).toBeInTheDocument();
    expect(screen.getByText("Showing 11–20 of 25")).toBeInTheDocument();
    expect(within(screen.getByText("Row 11").closest("tr")!).getByText("11")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Go to page 3" }));
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
    expect(screen.getByText("Row 25")).toBeInTheDocument();
  });
});
