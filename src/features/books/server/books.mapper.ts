import type { BookDetails, BookListItem } from "../books.types";
import type { Book } from "./book.entity";

export type BookAuthorRef = { id: number; name: string };

/** A book loaded with its category (`relations: { category: true }`). */
export type BookWithCategory = Book & { category: NonNullable<Book["category"]> };

const EXCERPT_LENGTH = 180;

/** First ~180 characters of the description, cut at a word boundary with "…"; null when empty. */
export function makeExcerpt(description: string | null): string | null {
  const text = description?.replace(/\s+/g, " ").trim();
  if (!text) return null;
  if (text.length <= EXCERPT_LENGTH) return text;
  const cut = text.slice(0, EXCERPT_LENGTH);
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace > EXCERPT_LENGTH / 2 ? cut.slice(0, lastSpace) : cut;
  return `${base.replace(/[\s,;:.\-–—]+$/u, "")}…`;
}

export function toBookListItem(book: BookWithCategory, authors: BookAuthorRef[]): BookListItem {
  const archived = book.archivedAt !== null;
  return {
    id: book.id,
    title: book.title,
    isbn: book.isbn,
    authors,
    category: { id: book.category.id, name: book.category.name },
    language: book.language,
    publicationYear: book.publicationYear,
    availableCopies: book.availableCopies,
    totalCopies: book.totalCopies,
    isAvailable: book.availableCopies > 0 && !archived,
    archived,
    coverUrl: book.coverUrl,
    excerpt: makeExcerpt(book.description),
  };
}

export function toBookDetails(book: BookWithCategory, authors: BookAuthorRef[], queueLength: number): BookDetails {
  return {
    ...toBookListItem(book, authors),
    publisher: book.publisher,
    description: book.description,
    queueLength,
  };
}
