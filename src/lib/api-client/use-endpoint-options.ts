"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import type { ComboboxOption } from "@/components/ui/combobox";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { PaginatedResponse } from "@/types/api";
import type { Endpoint } from "./endpoint";
import { useApiQuery } from "./hooks";

export interface UseEndpointOptionsInput<TItem> {
  /** A paginated list endpoint that accepts `search`. */
  endpoint: Endpoint<{ query: object; response: PaginatedResponse<TItem> }>;
  toOption: (item: TItem) => ComboboxOption;
  /** Fixed query merged into each request (e.g. `{ status: "ACTIVE" }`). */
  query?: Record<string, string | number | boolean | undefined>;
  limit?: number;
  debounceMs?: number;
  enabled?: boolean;
}

/**
 * Server-side search for a `Combobox` (adapted from the toolkit's useEndpointOptions): debounces the
 * typed text, queries the endpoint and maps each item to an option. Spread the result into
 * `<Combobox {...combo} />` together with value/onValueChange.
 */
export function useEndpointOptions<TItem>({
  endpoint,
  toOption,
  query,
  limit = 20,
  debounceMs = 250,
  enabled = true,
}: UseEndpointOptionsInput<TItem>) {
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search.trim(), debounceMs);
  const result = useApiQuery(
    endpoint,
    { query: { ...query, limit, search: debounced || undefined } },
    { enabled, placeholderData: keepPreviousData },
  );
  const items = result.data?.data;
  const options = useMemo(() => (items ?? []).map(toOption), [items, toOption]);
  return {
    items: items ?? [],
    options,
    onSearchChange: setSearch,
    loading: result.isFetching,
    errorMessage: result.error ? result.error.message : undefined,
  };
}
