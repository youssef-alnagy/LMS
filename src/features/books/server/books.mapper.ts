import type { BookDetails, BookListItem } from "../books.types";
import type { Book } from "./book.entity";

export type BookAuthorRef = { id: number; name: string };

/** A book loaded with its category (`relations: { category: true }`). */
export type BookWithCategory = Book & { category: NonNullable<Book["category"]> };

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
