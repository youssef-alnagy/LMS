import { endpoint } from "@/lib/api-client";
import type { PaginatedResponse } from "@/types/api";
import type { CreateBookBody, ListBooksQuery, UpdateBookBody } from "../books.schemas";
import type { BookDetails, BookListItem, RelatedBooks } from "../books.types";

export const booksApi = {
  list: endpoint<{ query: ListBooksQuery; response: PaginatedResponse<BookListItem> }>("GET", "/books"),
  get: endpoint<{ params: { id: number }; response: BookDetails }>("GET", "/books/:id"),
  related: endpoint<{ params: { id: number }; response: RelatedBooks }>("GET", "/books/:id/related"),
  byIsbn: endpoint<{ params: { isbn: string }; response: BookDetails }>("GET", "/books/by-isbn/:isbn"),
  create: endpoint<{ body: CreateBookBody; response: BookDetails }>("POST", "/books"),
  update: endpoint<{ params: { id: number }; body: UpdateBookBody; response: BookDetails }>("PATCH", "/books/:id"),
  archive: endpoint<{ params: { id: number }; response: BookDetails }>("POST", "/books/:id/archive"),
  unarchive: endpoint<{ params: { id: number }; response: BookDetails }>("POST", "/books/:id/unarchive"),
};
