"use client";

import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { useApiQuery } from "@/lib/api-client";
import { booksApi } from "../client/books.api";
import type { BookListItem } from "../books.types";
import { BookCard } from "./book-card";

function Row({ title, books, emptyText }: { title: string; books: BookListItem[]; emptyText: string }) {
  return (
    <section aria-label={title} className="space-y-4">
      <h2 className="text-foreground text-xl font-semibold tracking-tight ltr:font-serif">{title}</h2>
      {books.length === 0 ? (
        <p className="text-muted-foreground border-border bg-surface-muted/50 rounded-lg border border-dashed px-4 py-6 text-center text-sm">
          {emptyText}
        </p>
      ) : (
        <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0 sm:pb-4">
          {books.map((book) => (
            <li key={book.id} className="w-40 shrink-0 snap-start sm:w-44">
              <BookCard book={book} variant="compact" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** "More by this author" and "More in <category>" rows from the real catalogue (no recommendations are invented). */
export function RelatedBooks({
  bookId,
  authorCount,
  categoryName,
}: {
  bookId: number;
  authorCount: number;
  categoryName: string;
}) {
  const t = useTranslations("books.details.related");
  const query = useApiQuery(booksApi.related, { params: { id: bookId } }, { staleTime: 60_000 });

  if (query.isLoading) {
    return (
      <div className="space-y-4" aria-hidden="true">
        <Skeleton className="h-6 w-48" />
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-72 w-44 shrink-0 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }
  // Related rows are an extra: a failure must not break the page.
  if (query.error || !query.data) return null;

  return (
    <div className="space-y-10">
      <Row
        title={t("byAuthors", { count: authorCount })}
        books={query.data.byAuthors}
        emptyText={t("noMoreByAuthors", { count: authorCount })}
      />
      <Row
        title={t("sameCategory", { category: categoryName })}
        books={query.data.sameCategory}
        emptyText={t("noMoreInCategory")}
      />
    </div>
  );
}
