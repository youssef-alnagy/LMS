import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/components/forms/test-utils";
import { CatalogueBrowser } from "./catalogue-browser";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/en",
  useSearchParams: () => new URLSearchParams("search=dune&page=2"),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

function json(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

const book = {
  id: 7,
  title: "Dune",
  isbn: "9780306406157",
  authors: [{ id: 1, name: "Frank Herbert" }],
  category: { id: 2, name: "Fiction" },
  language: "en",
  publicationYear: 1965,
  availableCopies: 0,
  totalCopies: 3,
  isAvailable: false,
  archived: false,
};

function stubApi(books: unknown[]) {
  const fetchMock = vi.fn(async (url: string) =>
    url.startsWith("/api/categories")
      ? json({
          data: [{ id: 2, name: "Fiction", description: null, bookCount: 1 }],
          total: 1,
          page: 1,
          limit: 100,
          totalPages: 1,
        })
      : json({ data: books, total: books.length, page: 2, limit: 12, totalPages: 1 }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderBrowser() {
  return renderWithIntl(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <CatalogueBrowser />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  replace.mockClear();
});

describe("CatalogueBrowser", () => {
  it("sends the URL state to the API and renders book cards with a details link", async () => {
    const fetchMock = stubApi([book]);
    renderBrowser();
    const link = await screen.findByRole("link", { name: "Dune" });
    expect(link).toHaveAttribute("href", "/books/7");
    const card = within(link.closest("li") as HTMLElement);
    expect(card.getByText("Not available")).toBeInTheDocument();
    expect(card.getByText("0 of 3 copies available")).toBeInTheDocument();
    const listUrl =
      fetchMock.mock.calls.map(([url]) => url).find((url) => url.startsWith("/api/books")) ?? "";
    expect(listUrl).toContain("search=dune");
    expect(listUrl).toContain("page=2");
    expect(listUrl).toContain("sortBy=title");
  });

  it("shows the empty state and clears filters", async () => {
    stubApi([]);
    renderBrowser();
    expect(await screen.findByText("No books match your search")).toBeInTheDocument();
    // One in the search bar and one in the empty state: both reset everything.
    await userEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]!);
    expect(replace).toHaveBeenCalledWith("/en", { scroll: false });
  });
});
