"use client";

import { useMemo } from "react";
import type { FieldOption } from "@/components/forms/fields/field-types";
import { useApiQuery } from "@/lib/api-client";
import { categoriesApi } from "../client/categories.api";

/** Category list (public endpoint, up to 100) as select options for forms and filters. */
export function useCategoryOptions(): { options: FieldOption[]; isLoading: boolean } {
  const query = useApiQuery(
    categoriesApi.list,
    { query: { limit: 100, sortOrder: "ASC" } },
    { staleTime: 60_000 },
  );
  const options = useMemo(
    () =>
      (query.data?.data ?? []).map((category) => ({
        value: String(category.id),
        label: category.name,
      })),
    [query.data],
  );
  return { options, isLoading: query.isLoading };
}
