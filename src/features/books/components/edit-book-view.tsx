"use client";

import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { isApiError, useApiQuery } from "@/lib/api-client";
import { booksApi } from "../client/books.api";
import { BookForm } from "./book-form";

/** Loads one book (Staff may see archived titles) and renders the edit form. */
export function EditBookView({ id }: { id: number }) {
  const t = useTranslations("books");
  const query = useApiQuery(booksApi.get, { params: { id } });

  if (query.isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (query.error && isApiError(query.error) && query.error.statusCode === 404) {
    return (
      <EmptyState
        title={t("details.notFoundTitle")}
        description={t("details.notFoundDescription")}
      />
    );
  }
  if (query.error || !query.data) {
    return <ErrorState title={t("loadError")} onRetry={() => void query.refetch()} />;
  }
  return <BookForm key={query.data.id} endpoint={booksApi.update} oldData={query.data} />;
}
