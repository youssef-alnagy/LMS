"use client";

import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { isApiError, useApiQuery } from "@/lib/api-client";
import { categoriesApi } from "../client/categories.api";
import { CategoryForm } from "./category-form";

/** Loads one category and renders the edit form. */
export function EditCategoryView({ id }: { id: number }) {
  const t = useTranslations("categories");
  const query = useApiQuery(categoriesApi.get, { params: { id } });

  if (query.isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (query.error && isApiError(query.error) && query.error.statusCode === 404) {
    return <EmptyState title={t("notFoundTitle")} description={t("notFoundDescription")} />;
  }
  if (query.error || !query.data) {
    return <ErrorState title={t("loadError")} onRetry={() => void query.refetch()} />;
  }
  return <CategoryForm key={query.data.id} endpoint={categoriesApi.update} oldData={query.data} />;
}
