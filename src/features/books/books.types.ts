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
}

export interface BookDetails extends BookListItem {
  publisher: string | null;
  description: string | null;
  /** Members waiting (PENDING reservations), D-33. */
  queueLength: number;
}
