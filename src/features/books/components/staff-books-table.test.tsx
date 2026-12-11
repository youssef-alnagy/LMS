import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { callsTo, json, paginated, stubFetch, withQueryClient } from "@/features/loans/test-fixtures";
import { StaffBooksTable } from "./staff-books-table";

const nav = vi.hoisted(() => ({ search: "", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace }),
  usePathname: () => "/en/staff/books",
  useSearchParams: () => new URLSearchParams(nav.search),
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const book = {
  id: 7,
  title: "Dune",
  isbn: "9780306406157",
  authors: [{ id: 1, name: "Frank Herbert" }],
  category: { id: 2, name: "Fiction" },
  language: "en",
  publicationYear: 1965,
  availableCopies: 1,
  totalCopies: 3,
  isAvailable: true,
  archived: false,
};

function routes() {
  return stubFetch(
    (url) => (url.pathname === "/api/categories" ? json(paginated([{ id: 2, name: "Fiction", description: null, bookCount: 1 }])) : undefined),
    (url) => (url.pathname === "/api/books" ? json(paginated([book])) : undefined),
  );
}

beforeEach(() => {
  installDomPolyfills();
  nav.search = "";
  nav.replace.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("StaffBooksTable", () => {
  it("links the title to the book page and keeps only real operations in the row menu", async () => {
    routes();
    const user = userEvent.setup();
    renderWithIntl(withQueryClient(<StaffBooksTable />));
    expect(await screen.findByRole("link", { name: "Dune" })).toHaveAttribute("href", "/books/7");

    await user.click(screen.getByRole("button", { name: "Row actions" }));
    expect(await screen.findByRole("menuitem", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Archive" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /view/i })).not.toBeInTheDocument();
  });

  it("offers archived titles as a toggle inside the Filters panel", async () => {
    const fetchMock = routes();
    const user = userEvent.setup();
    renderWithIntl(withQueryClient(<StaffBooksTable />));
    await screen.findByText("Dune");
    await user.click(screen.getByRole("button", { name: /^Filters/ }));
    const toggle = screen.getByRole("checkbox", { name: "Show archived books" });
    await user.click(toggle);
    expect(nav.replace).toHaveBeenLastCalledWith("/en/staff/books?includeArchived=true", { scroll: false });
    expect(callsTo(fetchMock, "GET", "/api/books")[0]?.[0]).not.toContain("includeArchived");
    expect(within(screen.getByRole("search")).getByRole("button", { name: /^Filters/ })).toBeInTheDocument();
  });

  it("sends includeArchived from the URL", async () => {
    nav.search = "includeArchived=true";
    const fetchMock = routes();
    renderWithIntl(withQueryClient(<StaffBooksTable />));
    await screen.findByText("Dune");
    expect(callsTo(fetchMock, "GET", "/api/books")[0]?.[0]).toContain("includeArchived=true");
  });
});
