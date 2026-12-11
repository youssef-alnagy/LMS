import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { ConfirmDialogHost } from "@/components/ui/confirm-dialog";
import { Toaster } from "@/components/ui/toast";
import { CategoriesManager } from "./categories-manager";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/en/admin/categories",
  useSearchParams: () => new URLSearchParams(),
}));

const push = vi.hoisted(() => vi.fn());
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push }),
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

const categories = [
  { id: 1, name: "Fiction", description: "Novels", bookCount: 5 },
  { id: 2, name: "History", description: null, bookCount: 0 },
];

function stubApi(deleteResponse: () => Response) {
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === "DELETE") return deleteResponse();
    return json({ data: categories, total: 2, page: 1, limit: 20, totalPages: 1 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const deletes = (fetchMock: ReturnType<typeof stubApi>) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === "DELETE");

function renderManager() {
  return renderWithIntl(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <CategoriesManager />
      <ConfirmDialogHost />
      <Toaster />
    </QueryClientProvider>,
  );
}

async function openDeleteFor(name: string) {
  const user = userEvent.setup();
  const row = (await screen.findByText(name)).closest("tr") as HTMLElement;
  await user.click(within(row).getByRole("button", { name: "Delete" }));
  return user;
}

beforeEach(() => installDomPolyfills());
afterEach(() => vi.unstubAllGlobals());

describe("CategoriesManager", () => {
  it("lists categories with their book counts", async () => {
    stubApi(() => new Response(null, { status: 204 }));
    renderManager();
    expect(await screen.findByText("Fiction")).toBeInTheDocument();
    expect(screen.getByText("Novels")).toBeInTheDocument();
    expect(screen.getByText("History")).toBeInTheDocument();
  });

  it("links each name to its details page and 'New category' to the create page", async () => {
    stubApi(() => new Response(null, { status: 204 }));
    renderManager();
    expect(await screen.findByRole("link", { name: "Fiction" })).toHaveAttribute(
      "href",
      "/admin/categories/1",
    );
    expect(screen.getByRole("link", { name: /New category/ })).toHaveAttribute(
      "href",
      "/admin/categories/new",
    );
  });

  it("opens the edit page from the row's Edit action (no dialog)", async () => {
    stubApi(() => new Response(null, { status: 204 }));
    renderManager();
    const row = (await screen.findByText("History")).closest("tr") as HTMLElement;
    await userEvent.setup().click(within(row).getByRole("button", { name: "Edit" }));
    expect(push).toHaveBeenCalledWith("/admin/categories/2/edit");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks for confirmation and does not delete when cancelled", async () => {
    const fetchMock = stubApi(() => new Response(null, { status: 204 }));
    renderManager();
    const user = await openDeleteFor("History");
    expect(await screen.findByText("Delete this category?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(deletes(fetchMock)).toHaveLength(0);
  });

  it("deletes after confirmation", async () => {
    const fetchMock = stubApi(() => new Response(null, { status: 204 }));
    renderManager();
    const user = await openDeleteFor("History");
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(deletes(fetchMock)).toHaveLength(1));
    expect(deletes(fetchMock)[0]?.[0]).toBe("/api/categories/2");
    expect(await screen.findByText("The category was deleted.")).toBeInTheDocument();
  });

  it("shows the server's CATEGORY_IN_USE message when the category has books", async () => {
    stubApi(() =>
      json(
        {
          statusCode: 409,
          message: "This category has books and cannot be deleted.",
          error: "CATEGORY_IN_USE",
        },
        409,
      ),
    );
    renderManager();
    const user = await openDeleteFor("Fiction");
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    expect(
      await screen.findByText("This category has books and cannot be deleted."),
    ).toBeInTheDocument();
  });
});
