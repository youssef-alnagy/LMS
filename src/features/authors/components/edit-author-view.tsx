"use client";

import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { isApiError, useApiQuery } from "@/lib/api-client";
import { authorsApi } from "../client/authors.api";
import { AuthorForm } from "./author-form";

/** Loads one author and renders the shared form in edit mode. */
export function EditAuthorView({ id }: { id: number }) {
  const t = useTranslations("authors");
  const query = useApiQuery(authorsApi.get, { params: { id } });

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
    return <EmptyState title={t("notFoundTitle")} description={t("notFoundDescription")} />;
  }
  if (query.error || !query.data) {
    return <ErrorState title={t("loadError")} onRetry={() => void query.refetch()} />;
  }
  return (
    <AuthorForm
      key={query.data.updatedAt}
      endpoint={authorsApi.update}
      oldData={query.data}
    />
  );
}
