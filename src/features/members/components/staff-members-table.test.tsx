import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { ConfirmDialogHost } from "@/components/ui/confirm-dialog";
import { Toaster } from "@/components/ui/toast";
import { StaffMembersTable } from "./staff-members-table";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/en/staff/members",
  useSearchParams: () => new URLSearchParams("status="),
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function member(id: number, fullName: string, status: string) {
  return {
    id,
    fullName,
    email: `${fullName.split(" ")[0]?.toLowerCase()}@example.com`,
    role: "MEMBER",
    status,
    phone: null,
    preferredLanguage: "en",
    createdAt: "2026-01-01T00:00:00.000Z",
    activeLoans: 1,
    unpaidFinesTotal: "5.00",
  };
}

const members = [
  member(1, "Pia Pending", "PENDING"),
  member(2, "Anna Active", "ACTIVE"),
  member(3, "Sam Suspended", "SUSPENDED"),
];

function stubApi() {
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === "POST") return json({ ...members[0], status: "ACTIVE" });
    return json({ data: members, total: 3, page: 1, limit: 20, totalPages: 1 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const posts = (fetchMock: ReturnType<typeof stubApi>) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === "POST");

function renderTable() {
  return renderWithIntl(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <StaffMembersTable />
      <ConfirmDialogHost />
      <Toaster />
    </QueryClientProvider>,
  );
}

async function openMenuFor(name: string) {
  const user = userEvent.setup();
  const row = (await screen.findByText(name)).closest("tr") as HTMLElement;
  await user.click(row.querySelector("button[aria-label='Row actions']") as HTMLElement);
  return user;
}

beforeEach(() => installDomPolyfills());
afterEach(() => vi.unstubAllGlobals());

describe("StaffMembersTable", () => {
  it("lists members with a status filter", async () => {
    stubApi();
    renderTable();
    expect(await screen.findByText("Anna Active")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Status" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Filters/ }));
    expect(screen.getByRole("combobox", { name: "Status" })).toBeInTheDocument();
    expect(screen.getByText("Pending approval", { selector: "span" })).toBeInTheDocument();
  });

  it("offers Approve only for PENDING members", async () => {
    stubApi();
    renderTable();
    let user = await openMenuFor("Pia Pending");
    expect(await screen.findByRole("menuitem", { name: "Approve" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Reject" })).toBeInTheDocument();
    await user.keyboard("{Escape}");

    user = await openMenuFor("Anna Active");
    expect(await screen.findByRole("menuitem", { name: "Suspend" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Approve" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");

    await openMenuFor("Sam Suspended");
    expect(await screen.findByRole("menuitem", { name: "Reactivate" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Approve" })).not.toBeInTheDocument();
  });

  it("asks for confirmation before approving, and does nothing when cancelled", async () => {
    const fetchMock = stubApi();
    renderTable();
    const user = await openMenuFor("Pia Pending");
    await user.click(await screen.findByRole("menuitem", { name: "Approve" }));
    expect(await screen.findByText("Approve this member?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(posts(fetchMock)).toHaveLength(0);
  });

  it("POSTs the new status after confirmation", async () => {
    const fetchMock = stubApi();
    renderTable();
    const user = await openMenuFor("Pia Pending");
    await user.click(await screen.findByRole("menuitem", { name: "Approve" }));
    await user.click(await screen.findByRole("button", { name: "Approve" }));

    await waitFor(() => expect(posts(fetchMock)).toHaveLength(1));
    const [url, init] = posts(fetchMock)[0] as [string, RequestInit];
    expect(url).toBe("/api/members/1/status");
    expect(JSON.parse(String(init.body))).toEqual({ status: "ACTIVE" });
    expect(await screen.findByText("The member was approved.")).toBeInTheDocument();
  });

  it("warns that suspending cancels open reservations", async () => {
    stubApi();
    renderTable();
    const user = await openMenuFor("Anna Active");
    await user.click(await screen.findByRole("menuitem", { name: "Suspend" }));
    expect(await screen.findByText(/all open reservations will be cancelled/)).toBeInTheDocument();
  });
});
