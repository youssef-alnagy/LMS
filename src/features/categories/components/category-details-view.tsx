"use client";

import { ArrowLeft, Pencil } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { IdText } from "@/components/shared/id-text";
import { BookAvailabilityBadge } from "@/components/shared/status-badge";
import { FeatureTable } from "@/components/table/feature-table";
import { TableLink } from "@/components/table/table-link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { booksApi } from "@/features/books/client/books.api";
import type { BookListItem } from "@/features/books/books.types";
import { useBookLanguageOptions } from "@/features/books/hooks/use-book-language-options";
import { Link } from "@/i18n/navigation";
import { isApiError, useApiQuery } from "@/lib/api-client";
import { categoriesApi } from "../client/categories.api";

/** Category details page: name, description, book count and the books filed under it. */
export function CategoryDetailsView({ id }: { id: number }) {
  const t = useTranslations("categories");
  const tb = useTranslations("catalogue");
  const tbooks = useTranslations("books");
  const format = useFormatter();
  const languages = useBookLanguageOptions();
  const query = useApiQuery(categoriesApi.get, { params: { id } });

  const backLink = (
    <Button asChild variant="ghost" size="sm" className="-ms-3 mb-2">
      <Link href="/admin/categories">
        <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t("backToList")}
      </Link>
    </Button>
  );

  if (query.isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (query.error && isApiError(query.error) && query.error.statusCode === 404) {
    return (
      <>
        {backLink}
        <EmptyState title={t("notFoundTitle")} description={t("notFoundDescription")} />
      </>
    );
  }
  if (query.error || !query.data) {
    return <ErrorState title={t("loadError")} onRetry={() => void query.refetch()} />;
  }
  const category = query.data;

  return (
    <>
      {backLink}
      <PageHeader
        title={<span dir="auto">{category.name}</span>}
        actions={
          <Button asChild variant="outline">
            <Link href={`/admin/categories/${category.id}/edit`}>
              <Pencil aria-hidden="true" className="size-4" />
              {t("edit")}
            </Link>
          </Button>
        }
      />
      <div className="space-y-6">
        <Card>
          <CardContent className="grid gap-6 pt-6 sm:grid-cols-[1fr_auto]">
            <div className="min-w-0 space-y-1">
              <h2 className="text-muted-foreground text-sm">{t("details.about")}</h2>
              <p dir="auto" className="text-sm leading-relaxed whitespace-pre-line">
                {category.description ?? (
                  <span className="text-muted-foreground">{t("details.noDescription")}</span>
                )}
              </p>
            </div>
            <div className="space-y-1 sm:text-end">
              <h2 className="text-muted-foreground text-sm">{t("details.bookCount")}</h2>
              <p className="text-3xl font-semibold tabular-nums">{category.bookCount}</p>
            </div>
          </CardContent>
        </Card>

        <section aria-labelledby="category-books-title" className="space-y-3">
          <h2 id="category-books-title" className="text-lg font-semibold">
            {t("details.booksTitle")}
          </h2>
          <FeatureTable<BookListItem>
            endpoint={booksApi.list}
            query={{ categoryId: category.id }}
            rowKey={(book) => book.id}
            defaultSortBy="title"
            searchPlaceholder={t("details.searchPlaceholder")}
            emptyTitle={t("details.emptyTitle")}
            emptyDescription={t("details.emptyDescription")}
            filters={[
              { key: "language", label: tb("language"), options: languages },
              {
                key: "availability",
                label: tb("availability"),
                options: [
                  { value: "available", label: tb("availableOnly") },
                  { value: "unavailable", label: tb("unavailableOnly") },
                ],
              },
              { key: "includeArchived", label: tbooks("showArchived"), type: "toggle" },
            ]}
            columns={[
              {
                key: "title",
                header: t("details.columns.title"),
                sortable: true,
                cell: (book) => (
                  <TableLink href={`/books/${book.id}`}>
                    <span dir="auto">{book.title}</span>
                  </TableLink>
                ),
              },
              {
                key: "isbn",
                header: t("details.columns.isbn"),
                cell: (book) => <IdText value={book.isbn} />,
              },
              {
                key: "authors",
                header: t("details.columns.authors"),
                cell: (book) => (
                  <span dir="auto">
                    {format.list(
                      book.authors.map((author) => author.name),
                      { type: "unit", style: "narrow" },
                    )}
                  </span>
                ),
              },
              {
                key: "publicationYear",
                header: t("details.columns.year"),
                sortable: true,
                cell: (book) => <span className="tabular-nums">{book.publicationYear ?? "—"}</span>,
              },
              {
                key: "availability",
                header: t("details.columns.availability"),
                cell: (book) => (
                  <BookAvailabilityBadge available={book.isAvailable} archived={book.archived} />
                ),
              },
            ]}
          />
        </section>
      </div>
    </>
  );
}
