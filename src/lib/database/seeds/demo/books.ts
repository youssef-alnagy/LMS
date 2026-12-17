/**
 * Demo books from data/04-books.json, matched by ISBN (or the ISBN an earlier demo seed used). An
 * existing book keeps its copies and authors; its edition, cover and description are refreshed when
 * they differ. New books go through booksService.createBook, so every copy starts available.
 */
import type { DataSource } from "typeorm";
import { Book } from "@/features/books/server/book.entity";
import { booksService } from "@/features/books/server/books.service";
import { BOOKS } from "./data";
import type { AuthorKey } from "./types";

export async function seedBooks(
  dataSource: DataSource,
  categoryIds: Map<string, number>,
  authorIds: Map<AuthorKey, number>,
): Promise<void> {
  const repo = dataSource.getRepository(Book);
  let created = 0;
  let refreshed = 0;
  for (const b of BOOKS) {
    const existing =
      (await repo.findOneBy({ isbn: b.isbn })) ??
      (b.previousIsbn ? await repo.findOneBy({ isbn: b.previousIsbn }) : null);
    if (existing) {
      const refresh = {
        isbn: b.isbn,
        publisher: b.publisher,
        publicationYear: b.year,
        coverUrl: b.coverUrl ?? null,
        description: b.description,
      };
      if (
        (Object.keys(refresh) as (keyof typeof refresh)[]).some((k) => existing[k] !== refresh[k])
      ) {
        await repo.update({ id: existing.id }, refresh);
        refreshed++;
      }
      continue;
    }
    await booksService.createBook({
      title: b.title,
      isbn: b.isbn,
      authorIds: b.authors.map((key) => authorIds.get(key) as number),
      categoryId: categoryIds.get(b.category) as number,
      publisher: b.publisher,
      publicationYear: b.year,
      language: b.language,
      description: b.description,
      coverUrl: b.coverUrl ?? null,
      totalCopies: b.copies,
    });
    created++;
  }
  console.log(`Demo books: ${created} created, ${refreshed} refreshed.`);
}
