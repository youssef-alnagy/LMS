import { beforeEach, describe, expect, it } from "vitest";
import { authorsService } from "@/features/authors/server/authors.service";
import { createBookSchema } from "@/features/books/books.schemas";
import { booksService } from "@/features/books/server/books.service";
import { resetDatabase } from "../../../../test/db";
import { categoriesService } from "./categories.service";

beforeEach(resetDatabase);

const page = { page: 1, limit: 20 } as const;

async function bookIn(categoryId: number, isbn = "9780132350884") {
  const author = await authorsService.createAuthor({ name: "Some Author", biography: null });
  return booksService.createBook(
    createBookSchema.parse({
      title: "Book",
      isbn,
      authorIds: [author.id],
      categoryId,
      language: "en",
      totalCopies: 1,
    }),
  );
}

describe("categoriesService", () => {
  it("creates, lists (sorted by name, with search) and counts books", async () => {
    const b = await categoriesService.createCategory({ name: "Science", description: null });
    await categoriesService.createCategory({ name: "Art", description: "Drawing" });
    await bookIn(b.id);

    const all = await categoriesService.list(page);
    expect(all.data.map((c) => [c.name, c.bookCount])).toEqual([
      ["Art", 0],
      ["Science", 1],
    ]);
    expect(all).toMatchObject({ total: 2, page: 1, limit: 20, totalPages: 1 });
    expect(
      (await categoriesService.list({ ...page, search: "sci" })).data.map((c) => c.name),
    ).toEqual(["Science"]);
    expect((await categoriesService.list({ ...page, search: "100%" })).total).toBe(0);
  });

  it("rejects a duplicate name case-insensitively on create and update (409 CATEGORY_NAME_TAKEN)", async () => {
    await categoriesService.createCategory({ name: "History", description: null });
    const other = await categoriesService.createCategory({ name: "Poetry", description: null });
    await expect(
      categoriesService.createCategory({ name: "history", description: null }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: "CATEGORY_NAME_TAKEN",
    });
    await expect(
      categoriesService.updateCategory(other.id, { name: "HISTORY" }),
    ).rejects.toMatchObject({
      code: "CATEGORY_NAME_TAKEN",
    });
    // Renaming to its own name (different case) is allowed.
    expect((await categoriesService.updateCategory(other.id, { name: "POETRY" })).name).toBe(
      "POETRY",
    );
  });

  it("gets one category with its book count and 404s on a missing id", async () => {
    const c = await categoriesService.createCategory({ name: "Poetry", description: "Verse" });
    await bookIn(c.id);
    expect(await categoriesService.getCategory(c.id)).toEqual({
      id: c.id,
      name: "Poetry",
      description: "Verse",
      bookCount: 1,
    });
    await expect(categoriesService.getCategory(9999)).rejects.toMatchObject({
      statusCode: 404,
      code: "CATEGORY_NOT_FOUND",
    });
  });

  it("updates only the fields sent and 404s on a missing id", async () => {
    const c = await categoriesService.createCategory({ name: "Law", description: "old" });
    const updated = await categoriesService.updateCategory(c.id, { description: null });
    expect(updated).toMatchObject({ name: "Law", description: null });
    await expect(categoriesService.updateCategory(9999, { name: "X" })).rejects.toMatchObject({
      statusCode: 404,
      code: "CATEGORY_NOT_FOUND",
    });
  });

  it("refuses delete while any book exists (archived included) and deletes an empty category", async () => {
    const used = await categoriesService.createCategory({ name: "Used", description: null });
    const empty = await categoriesService.createCategory({ name: "Empty", description: null });
    const book = await bookIn(used.id);
    await expect(categoriesService.remove(used.id)).rejects.toMatchObject({
      statusCode: 409,
      code: "CATEGORY_IN_USE",
    });

    await booksService.archive(book.id);
    await expect(categoriesService.remove(used.id)).rejects.toMatchObject({
      code: "CATEGORY_IN_USE",
    });
    expect((await categoriesService.list(page)).data.find((c) => c.id === used.id)?.bookCount).toBe(
      1,
    );

    await categoriesService.remove(empty.id);
    expect((await categoriesService.list(page)).data.map((c) => c.id)).toEqual([used.id]);
    await expect(categoriesService.remove(empty.id)).rejects.toMatchObject({
      code: "CATEGORY_NOT_FOUND",
    });
  });
});
