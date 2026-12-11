import { beforeEach, describe, expect, it } from "vitest";
import { UserRole } from "@/enums";
import { authorsService } from "@/features/authors/server/authors.service";
import { categoriesService } from "@/features/categories/server/categories.service";
import { getDataSource, resetDatabase } from "../../../../test/db";
import { createBookSchema, listBooksQuery, updateBookSchema } from "../books.schemas";
import { booksService } from "./books.service";

const staff = { role: UserRole.LIBRARIAN };
const member = { role: UserRole.MEMBER };

let fiction: number;
let science: number;
let orwell: number;
let sagan: number;
let mahfouz: number;

beforeEach(async () => {
  await resetDatabase();
  fiction = (await categoriesService.createCategory({ name: "Fiction", description: null })).id;
  science = (await categoriesService.createCategory({ name: "Science", description: null })).id;
  orwell = (await authorsService.createAuthor({ name: "George Orwell", biography: null })).id;
  sagan = (await authorsService.createAuthor({ name: "Carl Sagan", biography: null })).id;
  mahfouz = (await authorsService.createAuthor({ name: "نجيب محفوظ", biography: null })).id;
});

const create = (over: Record<string, unknown> = {}) =>
  booksService.createBook(
    createBookSchema.parse({
      title: "Nineteen Eighty-Four",
      isbn: "9780451524935",
      authorIds: [orwell],
      categoryId: fiction,
      language: "en",
      totalCopies: 3,
      ...over,
    }),
  );
const update = (id: number, body: Record<string, unknown>) => booksService.updateBook(id, updateBookSchema.parse(body));
const list = (q: Record<string, unknown> = {}, viewer: { role: UserRole } | null = null) =>
  booksService.list(listBooksQuery.parse(q), viewer);
const titles = async (q: Record<string, unknown> = {}, viewer: { role: UserRole } | null = null) =>
  (await list(q, viewer)).data.map((b) => b.title);

/** Simulates copies on loan / held (the loans and reservations services arrive in Phase 7). */
async function setAvailable(id: number, available: number) {
  await (await getDataSource()).query(`UPDATE books SET available_copies = $1 WHERE id = $2`, [available, id]);
}

describe("create and validation", () => {
  it("creates a book with availableCopies = totalCopies and returns BookDetails", async () => {
    const book = await create({ publisher: "Signet", publicationYear: 1961, description: "Dystopia" });
    expect(book).toMatchObject({
      title: "Nineteen Eighty-Four",
      isbn: "9780451524935",
      authors: [{ id: orwell, name: "George Orwell" }],
      category: { id: fiction, name: "Fiction" },
      language: "en",
      publicationYear: 1961,
      publisher: "Signet",
      totalCopies: 3,
      availableCopies: 3,
      isAvailable: true,
      archived: false,
      queueLength: 0,
    });
  });

  it("stores the ISBN normalised and refuses a hyphenated duplicate (409 ISBN_TAKEN)", async () => {
    await create();
    await expect(create({ isbn: "978-0-451-52493-5", title: "Dup" })).rejects.toMatchObject({
      statusCode: 409,
      code: "ISBN_TAKEN",
    });
    expect((await list()).total).toBe(1);
  });

  it("rejects an invalid ISBN at the schema (400) and normalises hyphens/x", () => {
    expect(createBookSchema.safeParse({ title: "x", isbn: "9780451524936", authorIds: [1], categoryId: 1, language: "en", totalCopies: 1 }).success).toBe(false);
    const parsed = createBookSchema.parse({ title: "x", isbn: "0-8044-2957-x", authorIds: [1], categoryId: 1, language: "en", totalCopies: 1 });
    expect(parsed.isbn).toBe("080442957X");
  });

  it("404s on an unknown category or author, and dedupes author ids", async () => {
    await expect(create({ categoryId: 9999 })).rejects.toMatchObject({ statusCode: 404, code: "CATEGORY_NOT_FOUND" });
    await expect(create({ authorIds: [orwell, 9999] })).rejects.toMatchObject({ statusCode: 404, code: "AUTHOR_NOT_FOUND" });
    const book = await create({ authorIds: [orwell, orwell, sagan] });
    expect(book.authors.map((a) => a.id).sort()).toEqual([orwell, sagan].sort());
  });
});

describe("update, copy delta (D-13) and row lock", () => {
  it("applies the same delta to availableCopies when totalCopies changes", async () => {
    const book = await create({ totalCopies: 5 });
    await setAvailable(book.id, 2); // 3 in use
    const grown = await update(book.id, { totalCopies: 8 });
    expect(grown).toMatchObject({ totalCopies: 8, availableCopies: 5 });
    const shrunk = await update(book.id, { totalCopies: 4 });
    expect(shrunk).toMatchObject({ totalCopies: 4, availableCopies: 1 });
  });

  it("refuses a total below the in-use count (409 COPIES_BELOW_IN_USE with inUse)", async () => {
    const book = await create({ totalCopies: 5 });
    await setAvailable(book.id, 1); // 4 in use
    const error = await update(book.id, { totalCopies: 3 }).catch((e: unknown) => e);
    expect(error).toMatchObject({ statusCode: 409, code: "COPIES_BELOW_IN_USE", details: { inUse: 4 } });
    expect(await update(book.id, { totalCopies: 4 })).toMatchObject({ totalCopies: 4, availableCopies: 0 });
    expect((await booksService.getById(book.id, staff)).totalCopies).toBe(4);
  });

  it("edits a subset: partial updates leave other fields; null clears optional ones", async () => {
    const book = await create({ publisher: "Signet", publicationYear: 1961, description: "d" });
    const edited = await update(book.id, { title: "1984", publisher: null });
    expect(edited).toMatchObject({ title: "1984", publisher: null, publicationYear: 1961, description: "d", isbn: book.isbn });
  });

  it("replaces authors, changes category and checks ISBN uniqueness on change", async () => {
    const a = await create();
    const b = await create({ isbn: "9780553380163", title: "Brief History", authorIds: [sagan], categoryId: science });
    const moved = await update(a.id, { authorIds: [sagan, mahfouz], categoryId: science });
    expect(moved.authors.map((x) => x.id).sort()).toEqual([sagan, mahfouz].sort());
    expect(moved.category.id).toBe(science);
    await expect(update(a.id, { isbn: "978-0-553-38016-3" })).rejects.toMatchObject({ code: "ISBN_TAKEN" });
    // Re-sending its own ISBN (hyphenated) is fine.
    expect((await update(b.id, { isbn: "978-0-553-38016-3" })).isbn).toBe("9780553380163");
    await expect(update(a.id, { categoryId: 9999 })).rejects.toMatchObject({ code: "CATEGORY_NOT_FOUND" });
    await expect(update(a.id, { authorIds: [9999] })).rejects.toMatchObject({ code: "AUTHOR_NOT_FOUND" });
    await expect(update(9999, { title: "x" })).rejects.toMatchObject({ statusCode: 404, code: "BOOK_NOT_FOUND" });
  });

  it("serialises concurrent copy edits on the locked row (deltas both apply)", async () => {
    const book = await create({ totalCopies: 2 });
    await Promise.all([update(book.id, { totalCopies: 5 }).catch(() => undefined), update(book.id, { totalCopies: 5 }).catch(() => undefined)]);
    const after = await booksService.getById(book.id, staff);
    expect(after).toMatchObject({ totalCopies: 5, availableCopies: 5 });
  });
});

describe("archive / unarchive (FR-09, D-24)", () => {
  it("archives an idle book, is idempotent, and unarchives", async () => {
    const book = await create();
    const archived = await booksService.archive(book.id);
    expect(archived).toMatchObject({ archived: true, isAvailable: false });
    expect(await booksService.archive(book.id)).toMatchObject({ archived: true });
    expect(await booksService.unarchive(book.id)).toMatchObject({ archived: false, isAvailable: true });
    await expect(booksService.archive(9999)).rejects.toMatchObject({ code: "BOOK_NOT_FOUND" });
  });

  it("refuses to archive while a copy is on loan or held (409)", async () => {
    const book = await create({ totalCopies: 2 });
    await setAvailable(book.id, 1);
    await expect(booksService.archive(book.id)).rejects.toMatchObject({
      statusCode: 409,
      code: "BOOK_HAS_ACTIVE_LOANS_OR_RESERVATIONS",
    });
    expect((await booksService.getById(book.id, staff)).archived).toBe(false);
  });
});

describe("visibility of archived books", () => {
  it("hides archived books from the public list/details and shows them to staff on request", async () => {
    const visible = await create();
    const hidden = await create({ isbn: "9780553380163", title: "Hidden", authorIds: [sagan] });
    await booksService.archive(hidden.id);

    expect(await titles()).toEqual([visible.title]);
    expect(await titles({ includeArchived: "true" })).toEqual([visible.title]); // anonymous: flag ignored
    expect(await titles({ includeArchived: "true" }, member)).toEqual([visible.title]);
    expect(await titles({ includeArchived: "true" }, staff)).toEqual(["Hidden", visible.title]);
    expect(await titles({}, staff)).toEqual([visible.title]); // staff must opt in

    await expect(booksService.getById(hidden.id, null)).rejects.toMatchObject({ statusCode: 404, code: "BOOK_NOT_FOUND" });
    await expect(booksService.getById(hidden.id, member)).rejects.toMatchObject({ code: "BOOK_NOT_FOUND" });
    expect(await booksService.getById(hidden.id, staff)).toMatchObject({ archived: true });
    expect((await booksService.getById(visible.id, null)).title).toBe(visible.title);
  });

  it("looks up by ISBN (hyphens ok), including archived, 404 when unknown", async () => {
    const book = await create();
    await booksService.archive(book.id);
    expect((await booksService.getByIsbn("978-0-451-52493-5")).id).toBe(book.id);
    await expect(booksService.getByIsbn("9780553380163")).rejects.toMatchObject({ code: "BOOK_NOT_FOUND" });
  });
});

describe("search, filters, sorting and paging", () => {
  beforeEach(async () => {
    await create({ publicationYear: 1949 }); // Nineteen Eighty-Four, Orwell, Fiction, en
    await create({ isbn: "9780451526342", title: "Animal Farm", publicationYear: 1945, totalCopies: 1 });
    await create({ isbn: "9780345539434", title: "Cosmos", authorIds: [sagan], categoryId: science, publicationYear: 2013 });
    await create({ isbn: "9789771430070", title: "أولاد حارتنا", authorIds: [mahfouz], language: "ar", publicationYear: null });
  });

  it("matches title, author name, ISBN (with hyphens or partial) and category name", async () => {
    expect(await titles({ search: "farm" })).toEqual(["Animal Farm"]);
    expect(await titles({ search: "orwell" })).toEqual(["Animal Farm", "Nineteen Eighty-Four"]);
    expect(await titles({ search: "carl sagan" })).toEqual(["Cosmos"]);
    expect(await titles({ search: "978-0-345-53943-4" })).toEqual(["Cosmos"]);
    expect(await titles({ search: "9780451" })).toEqual(["Animal Farm", "Nineteen Eighty-Four"]);
    expect(await titles({ search: "science" })).toEqual(["Cosmos"]);
    expect(await titles({ search: "حارتنا" })).toEqual(["أولاد حارتنا"]);
    expect(await titles({ search: "محفوظ" })).toEqual(["أولاد حارتنا"]);
    expect(await titles({ search: "no such thing" })).toEqual([]);
    expect(await titles({ search: "%" })).toEqual([]); // wildcard characters are literal
  });

  it("does not duplicate a book when several of its authors match", async () => {
    await create({ isbn: "9780553380163", title: "Two Authors", authorIds: [orwell, sagan] });
    const result = await list({ search: "r" }); // matches both author names and more
    const ids = result.data.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(result.total).toBe(ids.length);
  });

  it("filters by author (including archived books for staff only) and combines with other filters", async () => {
    const twoAuthors = await create({ isbn: "9780553380163", title: "Two Authors", authorIds: [orwell, sagan] });
    expect(await titles({ authorId: orwell })).toEqual(["Animal Farm", "Nineteen Eighty-Four", "Two Authors"]);
    expect(await titles({ authorId: sagan })).toEqual(["Cosmos", "Two Authors"]);
    expect(await titles({ authorId: mahfouz })).toEqual(["أولاد حارتنا"]);
    expect((await list({ authorId: orwell })).total).toBe(3);
    expect(await titles({ authorId: orwell, categoryId: science })).toEqual([]);
    expect(await titles({ authorId: sagan, search: "two" })).toEqual(["Two Authors"]);
    expect(await titles({ authorId: 999999 })).toEqual([]);

    await booksService.archive(twoAuthors.id);
    expect(await titles({ authorId: sagan })).toEqual(["Cosmos"]);
    expect(await titles({ authorId: sagan, includeArchived: true }, staff)).toEqual(["Cosmos", "Two Authors"]);
    expect(await titles({ authorId: sagan, includeArchived: true }, null)).toEqual(["Cosmos"]);
    expect(listBooksQuery.safeParse({ authorId: "abc" }).success).toBe(false);
  });

  it("filters by category, language and availability", async () => {
    expect(await titles({ categoryId: science })).toEqual(["Cosmos"]);
    expect(await titles({ language: "ar" })).toEqual(["أولاد حارتنا"]);
    const farm = (await list({ search: "farm" })).data[0]!;
    await setAvailable(farm.id, 0);
    expect(await titles({ availability: "unavailable" })).toEqual(["Animal Farm"]);
    expect(await titles({ availability: "available" })).not.toContain("Animal Farm");
    expect((await list({ availability: "available" })).total).toBe(3);
    const row = (await list({ search: "farm" })).data[0]!;
    expect(row).toMatchObject({ availableCopies: 0, isAvailable: false });
  });

  it("sorts by title (default), publication year (unknown last) and createdAt", async () => {
    expect(await titles()).toEqual(["Animal Farm", "Cosmos", "Nineteen Eighty-Four", "أولاد حارتنا"]);
    expect(await titles({ sortOrder: "DESC" })).toEqual(["أولاد حارتنا", "Nineteen Eighty-Four", "Cosmos", "Animal Farm"]);
    expect(await titles({ sortBy: "publicationYear" })).toEqual(["Animal Farm", "Nineteen Eighty-Four", "Cosmos", "أولاد حارتنا"]);
    expect(await titles({ sortBy: "publicationYear", sortOrder: "DESC" })).toEqual(["Cosmos", "Nineteen Eighty-Four", "Animal Farm", "أولاد حارتنا"]);
    expect((await titles({ sortBy: "createdAt" }))[0]).toBe("أولاد حارتنا"); // newest first by default
    expect((await titles({ sortBy: "createdAt", sortOrder: "ASC" }))[0]).toBe("Nineteen Eighty-Four");
  });

  it("pages with correct totals and attaches authors to every row", async () => {
    const first = await list({ limit: 3 });
    expect(first).toMatchObject({ total: 4, page: 1, limit: 3, totalPages: 2 });
    expect(first.data).toHaveLength(3);
    const second = await list({ limit: 3, page: 2 });
    expect(second.data).toHaveLength(1);
    expect([...first.data, ...second.data].every((b) => b.authors.length === 1)).toBe(true);
    expect((await list({ limit: 3, page: 9 })).data).toEqual([]);
  });
});

/** A valid ISBN-13 for sequence number `n` (978 + 9 digits + check digit). */
function isbnFor(n: number): string {
  const body = `978${String(n).padStart(9, "0")}`;
  const sum = [...body].reduce((acc, digit, i) => acc + Number(digit) * (i % 2 === 0 ? 1 : 3), 0);
  return `${body}${(10 - (sum % 10)) % 10}`;
}

describe("cover URL and excerpt", () => {
  it("stores coverUrl on create/update and clears it with an empty string", async () => {
    const book = await create({ coverUrl: "https://covers.example.org/1984.jpg" });
    expect(book.coverUrl).toBe("https://covers.example.org/1984.jpg");
    expect((await update(book.id, { coverUrl: "/covers/1984.jpg" })).coverUrl).toBe("/covers/1984.jpg");
    expect((await update(book.id, { title: "Renamed" })).coverUrl).toBe("/covers/1984.jpg"); // untouched
    expect((await update(book.id, { coverUrl: "" })).coverUrl).toBeNull();
    expect((await create({ isbn: "9780451526342", title: "No cover" })).coverUrl).toBeNull();
  });

  it("list items carry coverUrl and a server-computed excerpt, details carry the full description", async () => {
    const long = Array.from({ length: 60 }, (_, i) => `word${i}`).join(" ");
    const book = await create({ description: long, coverUrl: "/covers/a.jpg" });
    await create({ isbn: "9780451526342", title: "Short", description: "A teaser." });
    await create({ isbn: "9780345539434", title: "Bare" });

    const rows = (await list()).data;
    const byTitle = (t: string) => rows.find((r) => r.title === t)!;
    const full = byTitle("Nineteen Eighty-Four");
    expect(full.coverUrl).toBe("/covers/a.jpg");
    expect(full.excerpt!.endsWith("…")).toBe(true);
    expect(full.excerpt!.length).toBeLessThanOrEqual(181);
    expect(long.startsWith(full.excerpt!.slice(0, -1))).toBe(true);
    expect(byTitle("Short")).toMatchObject({ excerpt: "A teaser.", coverUrl: null });
    expect(byTitle("Bare").excerpt).toBeNull();
    expect((await booksService.getById(book.id, null)).description).toBe(long);
    expect("description" in full).toBe(false); // lists never ship full descriptions
  });
});

describe("related books", () => {
  const add = (n: number, over: Record<string, unknown> = {}) =>
    create({ isbn: isbnFor(n), title: `Book ${String(n).padStart(2, "0")}`, ...over });

  it("returns byAuthors and sameCategory, excluding the book itself and duplicates", async () => {
    const source = await add(1, { authorIds: [orwell] });
    const sameAuthor = await add(2, { authorIds: [orwell, sagan], categoryId: science }); // byAuthors only
    const both = await add(3, { authorIds: [orwell] }); // same author AND same category -> byAuthors only
    const sameCat = await add(4, { authorIds: [sagan] }); // same category only
    await add(5, { authorIds: [sagan], categoryId: science }); // unrelated

    const related = await booksService.getRelated(source.id);
    expect(related.byAuthors.map((b) => b.id)).toEqual([sameAuthor.id, both.id]);
    expect(related.sameCategory.map((b) => b.id)).toEqual([sameCat.id]);
    const all = [...related.byAuthors, ...related.sameCategory].map((b) => b.id);
    expect(all).not.toContain(source.id);
    expect(new Set(all).size).toBe(all.length);
    expect(related.byAuthors[0]).toMatchObject({ coverUrl: null, excerpt: null });
    expect(related.byAuthors[0]!.authors).toEqual([
      { id: orwell, name: "George Orwell" },
      { id: sagan, name: "Carl Sagan" },
    ]);
  });

  it("orders by availability first, then title", async () => {
    const source = await add(1);
    const a = await add(2, { title: "A unavailable" });
    const b = await add(3, { title: "B available" });
    const c = await add(4, { title: "C available" });
    await setAvailable(a.id, 0);

    const { byAuthors, sameCategory } = await booksService.getRelated(source.id);
    expect(byAuthors.map((x) => x.id)).toEqual([b.id, c.id, a.id]);
    expect(sameCategory).toEqual([]); // everything is already in byAuthors
  });

  it("caps each list at 8", async () => {
    const source = await add(1);
    for (let n = 2; n <= 11; n++) await add(n); // 10 by the same author
    for (let n = 12; n <= 23; n++) await add(n, { authorIds: [sagan] }); // 12 in the same category only
    const related = await booksService.getRelated(source.id);
    expect(related.byAuthors).toHaveLength(8);
    expect(related.sameCategory).toHaveLength(8);
    // The 2 same-author books that missed the byAuthors cap may appear in sameCategory, never twice overall.
    const ids = [...related.byAuthors, ...related.sameCategory].map((x) => x.id);
    expect(new Set(ids).size).toBe(16);
  });

  it("never includes archived books, and 404s for an archived or unknown source", async () => {
    const source = await add(1);
    const archived = await add(2);
    const live = await add(3, { authorIds: [sagan] });
    await booksService.archive(archived.id);

    const related = await booksService.getRelated(source.id);
    expect(related.byAuthors).toEqual([]);
    expect(related.sameCategory.map((x) => x.id)).toEqual([live.id]);

    await expect(booksService.getRelated(archived.id)).rejects.toMatchObject({ statusCode: 404, code: "BOOK_NOT_FOUND" });
    await expect(booksService.getRelated(999999)).rejects.toMatchObject({ statusCode: 404, code: "BOOK_NOT_FOUND" });
  });

  it("returns empty lists for a book with no relatives", async () => {
    const source = await add(1);
    expect(await booksService.getRelated(source.id)).toEqual({ byAuthors: [], sameCategory: [] });
  });
});
