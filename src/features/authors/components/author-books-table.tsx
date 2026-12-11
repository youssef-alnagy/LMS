"use client";

import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { IdText } from "@/components/shared/id-text";
import { BookAvailabilityBadge } from "@/components/shared/status-badge";
import { FeatureTable } from "@/components/table/feature-table";
import { TableLink } from "@/components/table/table-link";
import { booksApi } from "@/features/books/client/books.api";
import type { BookListItem } from "@/features/books/books.types";
import { useBookLanguageLabel } from "@/features/books/hooks/use-book-language-options";
import { useCategoryOptions } from "@/features/categories/hooks/use-category-options";
import { useRouter } from "@/i18n/navigation";

/** The author's books on the details page: the shared books list filtered by `authorId`. */
export function AuthorBooksTable({ authorId }: { authorId: number }) {
  const t = useTranslations("authors");
  const tb = useTranslations("books");
  const tc = useTranslations("catalogue");
  const router = useRouter();
  const categories = useCategoryOptions();
  const languageLabel = useBookLanguageLabel();

  return (
    <FeatureTable<BookListItem>
      endpoint={booksApi.list}
      query={{ authorId }}
      rowKey={(book) => book.id}
      defaultSortBy="title"
      searchPlaceholder={t("details.booksSearchPlaceholder")}
      emptyTitle={t("details.booksEmptyTitle")}
      emptyDescription={t("details.booksEmptyDescription")}
      filters={[
        { key: "categoryId", label: tc("category"), type: "combobox", options: categories.options, placeholder: tc("allCategories") },
        {
          key: "availability",
          label: tc("availability"),
          options: [
            { value: "available", label: tc("availableOnly") },
            { value: "unavailable", label: tc("unavailableOnly") },
          ],
        },
        { key: "includeArchived", label: tb("showArchived"), type: "toggle" },
      ]}
      columns={[
        {
          key: "title",
          header: tb("columns.title"),
          sortable: true,
          cell: (book) => (
            <div className="min-w-0">
              <TableLink href={`/books/${book.id}`}>
                <span dir="auto">{book.title}</span>
              </TableLink>
              <p className="text-muted-foreground text-xs">{languageLabel(book.language)}</p>
            </div>
          ),
        },
        { key: "isbn", header: tb("columns.isbn"), cell: (book) => <IdText value={book.isbn} /> },
        { key: "category", header: tb("columns.category"), cell: (book) => book.category.name },
        {
          key: "publicationYear",
          header: tb("details.publicationYear"),
          sortable: true,
          cell: (book) => (book.publicationYear ? <span className="tabular-nums">{book.publicationYear}</span> : null),
        },
        {
          key: "copies",
          header: tb("columns.copies"),
          align: "end",
          cell: (book) => (
            <span className="tabular-nums">
              {tb("copiesValue", { available: book.availableCopies, total: book.totalCopies })}
            </span>
          ),
        },
        {
          key: "status",
          header: tb("columns.status"),
          cell: (book) => <BookAvailabilityBadge available={book.isAvailable} archived={book.archived} />,
        },
      ]}
      rowActions={(book) => [
        {
          label: t("details.editBook"),
          icon: <Pencil aria-hidden="true" className="size-4" />,
          onClick: () => router.push(`/staff/books/${book.id}/edit`),
        },
      ]}
    />
  );
}
