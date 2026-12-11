import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { categoriesApi } from "../client/categories.api";
import { CategoryForm } from "./category-form";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => router }));

const saved = { id: 7, name: "Poetry", description: "Verse", bookCount: 0 };

function stubApi() {
  const fetchMock = vi.fn(
    async () =>
      new Response(JSON.stringify(saved), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderForm(oldData?: typeof saved) {
  return renderWithIntl(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <CategoryForm
        endpoint={oldData ? categoriesApi.update : categoriesApi.create}
        oldData={oldData}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  installDomPolyfills();
  router.push.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("CategoryForm", () => {
  it("create mode: empty defaults, Create label, POST /categories, then opens the details page", async () => {
    const fetchMock = stubApi();
    const user = userEvent.setup();
    renderForm();
    expect(screen.getByLabelText(/^Name/)).toHaveValue("");
    await user.type(screen.getByLabelText(/^Name/), "Poetry");
    await user.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/categories");
    expect(init.method).toBe("POST");
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/admin/categories/7"));
  });

  it("edit mode: prefilled, update label, PATCH /categories/:id with the edited values", async () => {
    const fetchMock = stubApi();
    const user = userEvent.setup();
    renderForm(saved);
    expect(screen.getByLabelText(/^Name/)).toHaveValue("Poetry");
    expect(screen.getByLabelText(/^Description/)).toHaveValue("Verse");
    expect(screen.queryByRole("button", { name: "Create" })).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText(/^Name/));
    await user.type(screen.getByLabelText(/^Name/), "Verse");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/categories/7");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toMatchObject({ name: "Verse", description: "Verse" });
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/admin/categories/7"));
  });
});
