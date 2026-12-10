import { beforeEach, describe, expect, it } from "vitest";
import { createBookSchema } from "@/features/books/books.schemas";
import { booksService } from "@/features/books/server/books.service";
import { categoriesService } from "@/features/categories/server/categories.service";
import { resetDatabase } from "../../../../test/db";
import { authorsService } from "./authors.service";

beforeEach(resetDatabase);

const page = { page: 1, limit: 20 } as const;

describe("authorsService", () => {
  it("creates, gets and updates an author (only sent fields)", async () => {
    const a = await authorsService.createAuthor({ name: "Naguib Mahfouz", biography: "Nobel laureate" });
    expect(await authorsService.getAuthor(a.id)).toEqual({ id: a.id, name: "Naguib Mahfouz", biography: "Nobel laureate" });

    const renamed = await authorsService.updateAuthor(a.id, { name: "نجيب محفوظ" });
    expect(renamed).toEqual({ id: a.id, name: "نجيب محفوظ", biography: "Nobel laureate" });
    expect((await authorsService.updateAuthor(a.id, { biography: null })).biography).toBeNull();
    await expect(authorsService.getAuthor(999)).rejects.toMatchObject({ statusCode: 404, code: "AUTHOR_NOT_FOUND" });
    await expect(authorsService.updateAuthor(999, { name: "X" })).rejects.toMatchObject({ code: "AUTHOR_NOT_FOUND" });
  });

  it("lists with search, name order and bookCount (archived books included)", async () => {
    const category = await categoriesService.createCategory({ name: "Fiction", description: null });
    const zed = await authorsService.createAuthor({ name: "Zed Writer", biography: null });
    const amy = await authorsService.createAuthor({ name: "Amy Writer", biography: null });
    await authorsService.createAuthor({ name: "No Books", biography: null });
    const mk = (isbn: string, authorIds: number[]) =>
      booksService.createBook(
        createBookSchema.parse({ title: `T ${isbn}`, isbn, authorIds, categoryId: category.id, language: "en", totalCopies: 1 }),
      );
    const first = await mk("9780132350884", [zed.id, amy.id]);
    await mk("9780135957059", [zed.id]);
    await booksService.archive(first.id);

    const list = await authorsService.list(page);
    expect(list.data.map((a) => [a.name, a.bookCount])).toEqual([
      ["Amy Writer", 1],
      ["No Books", 0],
      ["Zed Writer", 2],
    ]);
    expect((await authorsService.list({ ...page, search: "writer" })).total).toBe(2);
    expect((await authorsService.list({ page: 2, limit: 2 })).data.map((a) => a.name)).toEqual(["Zed Writer"]);
    expect((await authorsService.list({ page: 2, limit: 2 })).totalPages).toBe(2);
  });
});
