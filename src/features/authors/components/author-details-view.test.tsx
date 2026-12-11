import { screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { callsTo, json, paginated, stubFetch, withQueryClient } from "@/features/loans/test-fixtures";
import type { AuthorDto } from "../authors.types";
import { AuthorDetailsView } from "./author-details-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/en/staff/authors/7",
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const author: AuthorDto = {
  id: 7,
  name: "George Orwell",
  biography: "English novelist and essayist.",
  nationality: "English",
  birthYear: 1903,
  deathYear: 1950,
  achievements: "Animal Farm (1945)\n\nNineteen Eighty-Four (1949)\n",
  bookCount: 1,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const book = {
  id: 42,
  title: "Animal Farm",
  isbn: "9780451526342",
  authors: [{ id: 7, name: "George Orwell" }],
  category: { id: 2, name: "Fiction" },
  language: "en",
  publicationYear: 1945,
  availableCopies: 1,
  totalCopies: 3,
  isAvailable: true,
  archived: false,
};

function routes(record: AuthorDto = author) {
  return stubFetch(
    (url) => (url.pathname === "/api/authors/7" ? json(record) : undefined),
    (url) => (url.pathname === "/api/categories" ? json(paginated([{ id: 2, name: "Fiction", description: null, bookCount: 1 }])) : undefined),
    (url) => (url.pathname === "/api/books" ? json(paginated([book])) : undefined),
  );
}

beforeEach(installDomPolyfills);
afterEach(() => vi.unstubAllGlobals());

describe("AuthorDetailsView", () => {
  it("shows the profile: name, nationality, life years, biography, achievements and an Edit link", async () => {
    routes();
    renderWithIntl(withQueryClient(<AuthorDetailsView id={7} />));

    expect(await screen.findByRole("heading", { level: 1, name: "George Orwell" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 }).nextElementSibling).toHaveTextContent("English · 1903 – 1950");
    expect(screen.getByText("English novelist and essayist.")).toBeInTheDocument();
    const achievements = screen.getByRole("list");
    expect(within(achievements).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Animal Farm (1945)",
      "Nineteen Eighty-Four (1949)",
    ]);
    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/staff/authors/7/edit");
    expect(screen.getByRole("link", { name: "Back to authors" })).toHaveAttribute("href", "/staff/authors");
    expect(screen.getByText("1 book")).toBeInTheDocument();
  });

  it("lists this author's books through the books endpoint with the authorId filter, linking to the book page", async () => {
    const fetchMock = routes();
    renderWithIntl(withQueryClient(<AuthorDetailsView id={7} />));

    expect(await screen.findByRole("link", { name: "Animal Farm" })).toHaveAttribute("href", "/books/42");
    expect(screen.getByRole("heading", { name: "Books by this author" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit book" })).toBeInTheDocument();
    expect(screen.getByText("Available")).toBeInTheDocument();
    expect(callsTo(fetchMock, "GET", "/api/books")[0]?.[0]).toContain("authorId=7");
  });

  it("hides empty fields instead of showing placeholders", async () => {
    routes({ ...author, biography: null, nationality: null, birthYear: null, deathYear: null, achievements: null });
    renderWithIntl(withQueryClient(<AuthorDetailsView id={7} />));

    await screen.findByRole("heading", { level: 1, name: "George Orwell" });
    expect(screen.queryByRole("heading", { name: "Biography" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /Achievements/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.queryByText(/Born|Died|—/)).not.toBeInTheDocument();
  });

  it("shows a not-found state for an unknown author", async () => {
    stubFetch(() => json({ statusCode: 404, message: "Author not found", error: "AUTHOR_NOT_FOUND" }, 404));
    renderWithIntl(withQueryClient(<AuthorDetailsView id={7} />));
    expect(await screen.findByText("Author not found")).toBeInTheDocument();
  });
});
