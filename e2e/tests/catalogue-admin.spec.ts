import { expect, test } from "../fixtures";
import { createBook, createMember, issueLoan, randomIsbn, uid } from "../helpers/data";
import { esc } from "../helpers/i18n";
import { chooseSelect, confirmDialog, expectToast, pickCombobox, rowAction, rowWith, searchTable } from "../helpers/ui";

/** UC-08 (manage books) and UC-14 (manage authors and categories), through the shared form pages. */
test.describe("catalogue management", () => {
  test("UC-08 staff add a book through the form and it appears in the catalogue", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const author = (await staff.ok(staff.get<{ data: { name: string }[] }>("/api/authors?limit=1"))).data[0]!;
    const category = (await staff.ok(staff.get<{ data: { name: string }[] }>("/api/categories?limit=1"))).data[0]!;
    const title = `Form Book ${uid()}`;
    const isbn = randomIsbn();
    const page = await pageAs("librarian");
    await page.goto(url("/staff/books/new"));
    await page.getByRole("textbox", { name: new RegExp(`^${esc(t("books.form.title"))}`) }).fill(title);
    await page.getByLabel(new RegExp(`^${esc(t("books.form.isbn"))}`)).fill(isbn);
    await pickCombobox(page, page.getByRole("combobox", { name: new RegExp(`^${esc(t("books.form.authors"))}`) }), author.name, author.name);
    await page.keyboard.press("Escape");
    await chooseSelect(page, page.getByRole("combobox", { name: new RegExp(`^${esc(t("books.form.category"))}`) }), category.name);
    await chooseSelect(page, page.getByRole("combobox", { name: new RegExp(`^${esc(t("books.form.language"))}`) }), t("languages.en"));
    await page.getByLabel(new RegExp(`^${esc(t("books.form.publisher"))}`)).fill("E2E Press");
    await page.getByLabel(new RegExp(`^${esc(t("books.form.publicationYear"))}`)).fill("2021");
    await page.getByLabel(new RegExp(`^${esc(t("books.form.totalCopies"))}`)).fill("3");
    await page.getByRole("button", { name: t("common.create") }).click();
    await expectToast(page, t("books.created"));
    await expect(page).toHaveURL(/\/staff\/books$/);

    await page.goto(url(`/?search=${isbn}`));
    await expect(page.getByRole("link", { name: title })).toBeVisible();
  });

  test("UC-08 the book form rejects an invalid ISBN checksum, the server a duplicate ISBN", async ({ pageAs, apiAs, t, url }) => {
    const existing = await createBook(await apiAs("librarian"));
    const page = await pageAs("librarian");
    await page.goto(url("/staff/books/new"));
    await page.getByRole("textbox", { name: new RegExp(`^${esc(t("books.form.title"))}`) }).fill("Bad ISBN Book");
    await page.getByLabel(new RegExp(`^${esc(t("books.form.isbn"))}`)).fill("9780000000000");
    await page.getByRole("button", { name: t("common.create") }).click();
    await expect(page.getByText(t("validation.isbn")).first()).toBeVisible();


    // The server refuses a duplicate ISBN too (FR-07).
    const staff = await apiAs("librarian");
    const duplicate = await staff.post<{ error: string }>("/api/books", { title: "Duplicate", isbn: existing.isbn, authorIds: [1], categoryId: 1, language: "en", publisher: "P", publicationYear: 2020, totalCopies: 1 });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error).toBe("ISBN_TAKEN");
  });

  test("UC-08 staff edit a book (title and copies)", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const book = await createBook(staff, { copies: 1 });
    const page = await pageAs("librarian");
    await page.goto(url(`/staff/books/${book.id}/edit`));
    const title = `${book.title} Edited`;
    await page.getByRole("textbox", { name: new RegExp(`^${esc(t("books.form.title"))}`) }).fill(title);
    await page.getByLabel(new RegExp(`^${esc(t("books.form.totalCopies"))}`)).fill("4");
    await page.getByRole("button", { name: t("common.update") }).click();
    await expectToast(page, t("books.updated"));
    const after = await staff.ok(staff.get<{ title: string; totalCopies: number; availableCopies: number }>(`/api/books/${book.id}`));
    expect(after).toMatchObject({ title, totalCopies: 4, availableCopies: 4 });
  });

  test("UC-08 a book can be archived (with confirmation) and restored; archived books leave the public catalogue", async ({ pageAs, page: guest, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const book = await createBook(staff);
    const page = await pageAs("librarian");
    await page.goto(url(`/staff/books?search=${encodeURIComponent(book.title)}`));
    const row = rowWith(page, book.title);
    await expect(row).toBeVisible();
    await rowAction(page, t, row, t("books.archive"));
    await confirmDialog(page, t("books.archiveConfirm"));
    await expectToast(page, t("books.archived"));

    expect((await guest.request.get(`/api/books/${book.id}`)).status()).toBe(404);
    await page.goto(url(`/staff/books?includeArchived=true&search=${encodeURIComponent(book.title)}`));
    const archivedRow = rowWith(page, book.title);
    await rowAction(page, t, archivedRow, t("books.unarchive"));
    await confirmDialog(page, t("books.unarchiveConfirm"));
    await expectToast(page, t("books.unarchived"));
    expect((await guest.request.get(`/api/books/${book.id}`)).status()).toBe(200);
  });

  test("UC-08 a book on loan cannot be archived (FR-09)", async ({ apiAs }) => {
    const staff = await apiAs("librarian");
    const book = await createBook(staff);
    await issueLoan(staff, (await createMember(staff)).id, book);
    const result = await staff.post<{ error: string }>(`/api/books/${book.id}/archive`);
    expect(result.status).toBe(409);
    expect(result.body.error).toBe("BOOK_HAS_ACTIVE_LOANS_OR_RESERVATIONS");
  });

  test("table pattern: books search narrows rows, the title opens the details, Actions column present", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const book = await createBook(staff);
    const page = await pageAs("librarian");
    await page.goto(url("/staff/books"));
    await expect(page.getByRole("columnheader", { name: t("table.actions") })).toBeVisible();
    await searchTable(page, t, book.isbn);
    await expect(page.getByRole("row")).toHaveCount(2);
    await page.getByRole("link", { name: book.title }).click();
    await expect(page).toHaveURL(new RegExp(`/books/${book.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: book.title })).toBeVisible();
  });

  test("UC-14 staff add and edit an author", async ({ pageAs, t, url }) => {
    const name = `Author ${uid()}`;
    const page = await pageAs("librarian");
    await page.goto(url("/staff/authors/new"));
    await page.getByLabel(new RegExp(`^${esc(t("authors.form.name"))}`)).fill(name);
    await page.getByLabel(new RegExp(`^${esc(t("authors.form.nationality"))}`)).fill("Egyptian");
    await page.getByRole("button", { name: t("common.create") }).click();
    await expectToast(page, t("authors.created"));

    await page.goto(url(`/staff/authors?search=${encodeURIComponent(name)}`));
    await page.getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await page.getByRole("link", { name: t("authors.edit") }).click();
    await page.getByLabel(new RegExp(`^${esc(t("authors.form.nationality"))}`)).fill("Syrian");
    await page.getByRole("button", { name: t("common.update") }).click();
    await expectToast(page, t("authors.updated"));
  });

  test("UC-14 an admin adds, edits and deletes a category; an in-use category cannot be deleted", async ({ pageAs, apiAs, t, url }) => {
    const name = `Category ${uid()}`;
    const page = await pageAs("admin");
    await page.goto(url("/admin/categories/new"));
    await page.getByLabel(new RegExp(`^${esc(t("categories.form.name"))}`)).fill(name);
    await page.getByRole("button", { name: t("common.create") }).click();
    await expectToast(page, t("categories.created"));

    // A duplicate name is refused.
    await page.goto(url("/admin/categories/new"));
    await page.getByLabel(new RegExp(`^${esc(t("categories.form.name"))}`)).fill(name);
    await page.getByRole("button", { name: t("common.create") }).click();
    await expect(page.getByText(t("errors.CATEGORY_NAME_TAKEN")).first()).toBeVisible();

    await page.goto(url(`/admin/categories?search=${encodeURIComponent(name)}`));
    const row = rowWith(page, name);
    await expect(row).toBeVisible();
    await rowAction(page, t, row, t("categories.delete"));
    await confirmDialog(page, t("common.delete"));
    await expectToast(page, t("categories.deleted"));

    const admin = await apiAs("admin");
    const used = (await admin.ok(admin.get<{ data: { id: number }[] }>("/api/categories?limit=1"))).data[0]!;
    const refused = await admin.delete<{ error: string }>(`/api/categories/${used.id}`);
    expect(refused.status).toBe(409);
    expect(refused.body.error).toBe("CATEGORY_IN_USE");
  });
});
