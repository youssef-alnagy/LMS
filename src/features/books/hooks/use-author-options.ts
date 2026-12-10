"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import type { FieldOption } from "@/components/forms/fields/field-types";
import { useApiQuery } from "@/lib/api-client";
import { authorsApi } from "@/features/authors/client/authors.api";

const SEARCH_DEBOUNCE_MS = 250;

/** Async author search for the book form's multi combo-box (Staff endpoint). */
export function useAuthorOptions(): {
  options: FieldOption[];
  loading: boolean;
  onSearchChange: (text: string) => void;
} {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), text === "" ? 0 : SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const query = useApiQuery(
    authorsApi.list,
    { query: { search: search || undefined, limit: 20, sortOrder: "ASC" } },
    { placeholderData: keepPreviousData, staleTime: 30_000 },
  );
  const options = useMemo(
    () =>
      (query.data?.data ?? []).map((author) => ({ value: String(author.id), label: author.name })),
    [query.data],
  );
  return { options, loading: query.isFetching && !query.data, onSearchChange: setText };
}
