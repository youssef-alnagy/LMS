import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { ConfirmDialogHost } from "@/components/ui/confirm-dialog";
import { Toaster } from "@/components/ui/toast";
import { UsersManager } from "./users-manager";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/en/admin/users",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/i18n/navigation", () => ({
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

function account(id: number, fullName: string, role: string, status = "ACTIVE") {
  return {
    id,
    fullName,
    email: `${fullName.split(" ")[0]?.toLowerCase()}@library.local`,
    role,
    status,
    phone: null,
    preferredLanguage: "en",
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

const accounts = [
  account(1, "Ada Admin", "ADMIN"),
  account(2, "Lia Librarian", "LIBRARIAN"),
  account(3, "Dan Deactivated", "LIBRARIAN", "DEACTIVATED"),
];

function stubApi(patchResponse: () => Response = () => json({ ...accounts[1], role: "ADMIN" })) {
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === "PATCH") return patchResponse();
    return json({ data: accounts, total: 3, page: 1, limit: 20, totalPages: 1 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const patches = (fetchMock: ReturnType<typeof stubApi>) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH");

function renderManager() {
  return renderWithIntl(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <UsersManager currentUserId={1} />
      <ConfirmDialogHost />
      <Toaster />
    </QueryClientProvider>,
  );
}

async function rowFor(name: string) {
  return (await screen.findByText(name)).closest("tr") as HTMLElement;
}

async function chooseRole(name: string, role: string) {
  const user = userEvent.setup();
  await user.click(within(await rowFor(name)).getByRole("button", { name: "Change role" }));
  const dialog = await screen.findByRole("dialog", { name: "Change role" });
  await user.click(within(dialog).getByRole("combobox", { name: /^Role/ }));
  await user.click(await screen.findByRole("option", { name: role }));
  await user.click(within(dialog).getByRole("button", { name: "Continue" }));
  return user;
}

beforeEach(() => installDomPolyfills());
afterEach(() => vi.unstubAllGlobals());

describe("UsersManager", () => {
  it("links each name to the account's details page", async () => {
    stubApi();
    renderManager();
    expect(await screen.findByRole("link", { name: "Lia Librarian" })).toHaveAttribute(
      "href",
      "/admin/users/2",
    );
    expect(screen.getByRole("link", { name: "Ada Admin" })).toHaveAttribute(
      "href",
      "/admin/users/1",
    );
  });

  it("'New staff account' navigates to the create page instead of opening a dialog", async () => {
    stubApi();
    renderManager();
    expect(await screen.findByRole("link", { name: /New staff account/ })).toHaveAttribute(
      "href",
      "/admin/users/new",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("hides actions on the current user's own row", async () => {
    stubApi();
    renderManager();
    const own = (await screen.findByText("Ada Admin")).closest("tr") as HTMLElement;
    expect(within(own).queryByRole("button", { name: "Change role" })).toBeNull();
    expect(within(own).queryByRole("button", { name: "Deactivate" })).toBeNull();
    const other = (await screen.findByText("Lia Librarian")).closest("tr") as HTMLElement;
    expect(within(other).getByRole("button", { name: "Change role" })).toBeInTheDocument();
  });

  it("asks for confirmation before changing a role and does nothing when cancelled", async () => {
    const fetchMock = stubApi();
    renderManager();
    const user = await chooseRole("Lia Librarian", "Administrator");
    expect(await screen.findByText("Change this account's role?")).toBeInTheDocument();
    expect(patches(fetchMock)).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(patches(fetchMock)).toHaveLength(0);
  });

  it("sends PATCH /users/:id/role after confirmation", async () => {
    const fetchMock = stubApi();
    renderManager();
    const user = await chooseRole("Lia Librarian", "Administrator");
    await user.click(await screen.findByRole("button", { name: "Change role" }));

    await waitFor(() => expect(patches(fetchMock)).toHaveLength(1));
    const [url, init] = patches(fetchMock)[0] as [string, RequestInit];
    expect(url).toBe("/api/users/2/role");
    expect(JSON.parse(String(init.body))).toEqual({ role: "ADMIN" });
    expect(await screen.findByText("The role was changed.")).toBeInTheDocument();
  });

  it("offers Deactivate for active accounts and Activate for inactive ones", async () => {
    stubApi();
    renderManager();
    const active = within(await rowFor("Lia Librarian"));
    expect(active.getByRole("button", { name: "Deactivate" })).toBeInTheDocument();
    expect(active.queryByRole("button", { name: "Activate" })).not.toBeInTheDocument();
    const inactive = within(await rowFor("Dan Deactivated"));
    expect(inactive.getByRole("button", { name: "Activate" })).toBeInTheDocument();
    expect(inactive.queryByRole("button", { name: "Deactivate" })).not.toBeInTheDocument();
  });
});
