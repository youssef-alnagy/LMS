import { beforeEach, describe, expect, it } from "vitest";
import { createAuthorSchema, updateAuthorSchema } from "../authors.schemas";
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
    expect(await authorsService.getAuthor(a.id)).toMatchObject({
      id: a.id,
      name: "Naguib Mahfouz",
      biography: "Nobel laureate",
      nationality: null,
      birthYear: null,
      deathYear: null,
      achievements: null,
      bookCount: 0,
    });

    const renamed = await authorsService.updateAuthor(a.id, { name: "نجيب محفوظ" });
    expect(renamed).toMatchObject({ id: a.id, name: "نجيب محفوظ", biography: "Nobel laureate" });
    expect((await authorsService.updateAuthor(a.id, { biography: null })).biography).toBeNull();
    await expect(authorsService.getAuthor(999)).rejects.toMatchObject({ statusCode: 404, code: "AUTHOR_NOT_FOUND" });
    await expect(authorsService.updateAuthor(999, { name: "X" })).rejects.toMatchObject({ code: "AUTHOR_NOT_FOUND" });
  });

  it("stores the profile fields from the schema and leaves unsent ones alone on PATCH", async () => {
    const body = createAuthorSchema.parse({
      name: "George Orwell",
      biography: "English novelist.",
      nationality: "English",
      birthYear: "1903",
      deathYear: 1950,
      achievements: "Animal Farm (1945)\nNineteen Eighty-Four (1949)",
    });
    const a = await authorsService.createAuthor(body);
    expect(a).toMatchObject({ nationality: "English", birthYear: 1903, deathYear: 1950 });
    expect(a.achievements?.split("\n")).toHaveLength(2);

    const patched = await authorsService.updateAuthor(a.id, updateAuthorSchema.parse({ nationality: "British" }));
    expect(patched).toMatchObject({ nationality: "British", birthYear: 1903, deathYear: 1950, biography: "English novelist." });
    const cleared = await authorsService.updateAuthor(a.id, updateAuthorSchema.parse({ deathYear: "", achievements: "" }));
    expect(cleared).toMatchObject({ deathYear: null, achievements: null, birthYear: 1903 });
  });

  it("checks the life years against the stored ones on PATCH (400 on death before birth)", async () => {
    const a = await authorsService.createAuthor({ name: "Alive", birthYear: 1950 });
    await expect(authorsService.updateAuthor(a.id, { deathYear: 1940 })).rejects.toMatchObject({
      statusCode: 400,
      validationErrors: [{ field: "deathYear", message: "authors.validation.deathBeforeBirth" }],
    });
    expect((await authorsService.updateAuthor(a.id, { deathYear: 2000 })).deathYear).toBe(2000);
  });

  it("getAuthor and list report bookCount and a short biography excerpt", async () => {
    const category = await categoriesService.createCategory({ name: "Fiction", description: null });
    const long = "A long biography. ".repeat(40);
    const a = await authorsService.createAuthor({ name: "Writer", biography: long, nationality: "Egyptian", birthYear: 1911 });
    await booksService.createBook(
      createBookSchema.parse({ title: "T", isbn: "9780132350884", authorIds: [a.id], categoryId: category.id, language: "en", totalCopies: 1 }),
    );
    expect((await authorsService.getAuthor(a.id)).bookCount).toBe(1);
    const row = (await authorsService.list(page)).data[0]!;
    expect(row).toMatchObject({ name: "Writer", bookCount: 1, nationality: "Egyptian", birthYear: 1911 });
    expect(row.biographyExcerpt?.length).toBeLessThan(long.length);
    expect(row.biographyExcerpt?.endsWith("…")).toBe(true);
    expect(row).not.toHaveProperty("biography");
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
