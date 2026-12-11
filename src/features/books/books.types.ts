export interface BookListItem {
  id: number;
  title: string;
  isbn: string;
  authors: { id: number; name: string }[];
  category: { id: number; name: string };
  language: string;
  publicationYear: number | null;
  availableCopies: number;
  totalCopies: number;
  isAvailable: boolean;
  archived: boolean;
  coverUrl: string | null;
  /** Short teaser of the description (~180 chars, cut at a word boundary), for catalogue cards. */
  excerpt: string | null;
}

export interface BookDetails extends BookListItem {
  publisher: string | null;
  description: string | null;
  /** Members waiting (PENDING reservations), D-33. */
  queueLength: number;
}

/** `GET /api/books/:id/related`: up to 8 each; `sameCategory` never repeats `byAuthors`. */
export interface RelatedBooks {
  byAuthors: BookListItem[];
  sameCategory: BookListItem[];
}
