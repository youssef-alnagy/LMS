import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { BookForm } from "./book-form";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => router }));

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const page = <T,>(data: T[]) => ({ data, total: data.length, page: 1, limit: 100, totalPages: 1 });

const created = {
  id: 9,
  title: "Dune",
  isbn: "9780306406157",
  authors: [{ id: 3, name: "Frank Herbert" }],
  category: { id: 2, name: "Fiction" },
  language: "en",
  publicationYear: 1965,
  availableCopies: 2,
  totalCopies: 2,
  isAvailable: true,
  archived: false,
  publisher: null,
  description: null,
  queueLength: 0,
};

function stubApi() {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "POST") return json(created, 201);
    if (url.startsWith("/api/categories"))
      return json(page([{ id: 2, name: "Fiction", description: null, bookCount: 4 }]));
    if (url.startsWith("/api/authors")) {
      return json(page([{ id: 3, name: "Frank Herbert", biography: null, bookCount: 1 }]));
    }
    return json({}, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderForm() {
  return renderWithIntl(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <BookForm />
    </QueryClientProvider>,
  );
}

const posts = (fetchMock: ReturnType<typeof stubApi>) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === "POST");

beforeEach(() => {
  installDomPolyfills();
  router.push.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("BookForm", () => {
  it("shows the ISBN checksum error and does not submit", async () => {
    const fetchMock = stubApi();
    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByLabelText(/^Title/), "Dune");
    await user.type(screen.getByLabelText(/^ISBN/), "9780306406158");
    await user.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByText("Enter a valid ISBN-10 or ISBN-13")).toBeInTheDocument();
    expect(posts(fetchMock)).toHaveLength(0);
  });

  it("requires at least one author", async () => {
    const fetchMock = stubApi();
    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByLabelText(/^Title/), "Dune");
    await user.type(screen.getByLabelText(/^ISBN/), "978-0-306-40615-7");
    await user.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByText("Select at least one option")).toBeInTheDocument();
    expect(posts(fetchMock)).toHaveLength(0);
  });

  it("sends the schema output and returns to the list on success", async () => {
    const fetchMock = stubApi();
    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByLabelText(/^Title/), "  Dune ");
    await user.type(screen.getByLabelText(/^ISBN/), "978-0-306-40615-7");
    await user.click(screen.getByRole("combobox", { name: /^Authors/ }));
    await user.click(await screen.findByRole("option", { name: "Frank Herbert" }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("combobox", { name: /^Category/ }));
    await user.click(await screen.findByRole("option", { name: "Fiction" }));
    await user.click(screen.getByRole("combobox", { name: /^Language/ }));
    await user.click(await screen.findByRole("option", { name: "English" }));
    await user.type(screen.getByLabelText(/^Publication year/), "1965");
    await user.clear(screen.getByLabelText(/^Total copies/));
    await user.type(screen.getByLabelText(/^Total copies/), "2");
    await user.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(() => expect(posts(fetchMock)).toHaveLength(1));
    const [url, init] = posts(fetchMock)[0] as [string, RequestInit];
    expect(url).toBe("/api/books");
    expect(JSON.parse(String(init.body))).toEqual({
      title: "Dune",
      isbn: "9780306406157",
      authorIds: [3],
      categoryId: 2,
      publisher: null,
      publicationYear: 1965,
      language: "en",
      description: null,
      totalCopies: 2,
    });
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/staff/books"));
  });
});
