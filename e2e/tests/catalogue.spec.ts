import { expect, test } from "../fixtures";
import { createBook } from "../helpers/data";
import { esc } from "../helpers/i18n";
import { rawKeysOnPage } from "../helpers/ui";

/** UC-03: guests (and everyone else) search, browse and open books. */
test.describe("catalogue", () => {
  test("UC-03 a guest searches the catalogue by title and opens the book", async ({ page, apiAs, t, url }) => {
    const book = await createBook(await apiAs("librarian"));
    await page.goto(url("/"));
    await expect(page.getByRole("heading", { level: 1, name: t("catalogue.title") })).toBeVisible();
    await page.getByRole("combobox", { name: t("catalogue.search.label") }).fill(book.title);
    await page.getByRole("button", { name: t("catalogue.search.submit"), exact: true }).click();
    const result = page.getByRole("list", { name: t("catalogue.listLabel") }).getByRole("link", { name: book.title });
    await expect(result).toBeVisible();
    await result.click();
    await expect(page).toHaveURL(new RegExp(`/books/${book.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: book.title })).toBeVisible();
    await expect(page.getByText(book.isbn)).toBeVisible();
  });

  test("UC-03 searching by ISBN finds the book and a nonsense search shows the empty state", async ({ page, apiAs, t, url }) => {
    const book = await createBook(await apiAs("librarian"));
    await page.goto(url(`/?search=${book.isbn}`));
    await expect(page.getByRole("link", { name: book.title })).toBeVisible();
    await page.goto(url("/?search=zzzz-no-such-book-zzzz"));
    await expect(page.getByText(t("catalogue.emptyTitle"))).toBeVisible();
  });

  test("UC-03 browse by category narrows the list", async ({ page, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const book = await createBook(staff);
    const details = await staff.ok(staff.get<{ category: { id: number; name: string } }>(`/api/books/${book.id}`));
    await page.goto(url("/"));
    await page.getByRole("navigation", { name: t("catalogue.browseByCategory") }).getByRole("button", { name: details.category.name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`categoryId=${details.category.id}`));

    // The same search finds the book in its own category and not in another one.
    await page.goto(url(`/?categoryId=${details.category.id}&search=${encodeURIComponent(book.title)}`));
    await expect(page.getByRole("list", { name: t("catalogue.listLabel") }).getByRole("link", { name: book.title })).toBeVisible();
    const categories = await staff.ok(staff.get<{ data: { id: number }[] }>("/api/categories"));
    const other = categories.data.find((c) => c.id !== details.category.id)!;
    await page.goto(url(`/?categoryId=${other.id}&search=${encodeURIComponent(book.title)}`));
    await expect(page.getByText(t("catalogue.emptyTitle"))).toBeVisible();
  });

  test("UC-03 a guest sees availability and is asked to sign in to reserve an unavailable book", async ({ page, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const holder = await staff.ok(staff.post<{ id: number }>("/api/members", { fullName: "Holder", email: `holder.${Date.now()}@library.local`, password: "Passw0rdE2E", preferredLanguage: "en" }));
    const book = await createBook(staff, { copies: 1 });
    await staff.ok(staff.post("/api/loans", { memberId: holder.id, bookId: book.id }));
    await page.goto(url(`/books/${book.id}`));
    await expect(page.getByText(t("books.details.status.unavailable"), { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: new RegExp(`^${esc(t("books.details.reserve.signIn"))}`) })).toBeVisible();
    expect(await rawKeysOnPage(page)).toEqual([]);
  });

  test("UC-03 an unknown book id shows the not-found state", async ({ page, url }) => {
    const response = await page.goto(url("/books/99999999"));
    expect(response?.status()).toBe(404);
  });
});
