import "server-only";
import type { SelectQueryBuilder } from "typeorm";
import { containsPattern } from "@/lib/database/search";
import type { ListBooksParams } from "../books.schemas";
import { normalizeIsbn } from "../isbn";
import type { Book } from "./book.entity";

/**
 * Catalogue search (FR-14, FR-15, FR-16). The query builder is expected to alias `Book` as `b`
 * and its category as `c`. Search is a case-insensitive contains match over title, author name,
 * category name and ISBN (input normalised, so "978-0-13…" finds the stored digits); the trigram
 * GIN indexes on `books.title` and `authors.name` accelerate the `ILIKE '%term%'` predicates.
 * Matches are collected with `b.id IN (… UNION …)`, so rows are never duplicated by a join.
 */
export function applyBookFilters(
  qb: SelectQueryBuilder<Book>,
  params: Pick<ListBooksParams, "search" | "categoryId" | "authorId" | "language" | "availability">,
  includeArchived: boolean,
): void {
  if (!includeArchived) qb.andWhere("b.archivedAt IS NULL");
  if (params.categoryId !== undefined)
    qb.andWhere("b.categoryId = :categoryId", { categoryId: params.categoryId });
  if (params.authorId !== undefined) {
    qb.andWhere(
      "EXISTS (SELECT 1 FROM book_authors bf WHERE bf.book_id = b.id AND bf.author_id = :authorId)",
      {
        authorId: params.authorId,
      },
    );
  }
  if (params.language) qb.andWhere("b.language = :language", { language: params.language });
  // Matches `isAvailable` in the DTO: archived books are never "available".
  if (params.availability === "available")
    qb.andWhere("b.availableCopies > 0 AND b.archivedAt IS NULL");
  if (params.availability === "unavailable")
    qb.andWhere("(b.availableCopies = 0 OR b.archivedAt IS NOT NULL)");

  if (params.search) {
    // A UNION of indexed lookups instead of one OR across joins: each branch uses its own index
    // (trigram on title/author name, category id), which keeps the count fast at 50k books (NFR-02).
    const branches = [
      "SELECT sb.id FROM books sb WHERE sb.title ILIKE :term",
      "SELECT sb.id FROM books sb INNER JOIN categories sc ON sc.id = sb.category_id WHERE sc.name ILIKE :term",
      "SELECT ba.book_id FROM book_authors ba INNER JOIN authors a ON a.id = ba.author_id WHERE a.name ILIKE :term",
    ];
    const isbnTerm = normalizeIsbn(params.search);
    if (/^[0-9X]+$/.test(isbnTerm)) {
      branches.push("SELECT sb.id FROM books sb WHERE sb.isbn LIKE :isbnTerm");
      qb.setParameter("isbnTerm", `%${isbnTerm}%`);
    }
    qb.andWhere(`b.id IN (${branches.join(" UNION ")})`, { term: containsPattern(params.search) });
  }
}

/** Sort by title (default), publication year (unknown years last) or date added (newest first by default). */
export function applyBookSort(
  qb: SelectQueryBuilder<Book>,
  params: Pick<ListBooksParams, "sortBy" | "sortOrder">,
): void {
  const sortBy = params.sortBy ?? "title";
  const order = params.sortOrder ?? (sortBy === "createdAt" ? "DESC" : "ASC");
  if (sortBy === "publicationYear") qb.orderBy("b.publicationYear", order, "NULLS LAST");
  else qb.orderBy(sortBy === "createdAt" ? "b.createdAt" : "b.title", order);
  qb.addOrderBy("b.id", "ASC");
}
