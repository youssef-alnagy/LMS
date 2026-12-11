"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { useApiQuery, type Endpoint } from "@/lib/api-client";
import type { PaginatedResponse, SortOrder } from "@/types/api";
import { DataTable, type DataTableColumn, type RowAction } from "./data-table";
import { FilterBar, filterDefaults, type FeatureTableFilter } from "./filter-bar";
import { Pagination } from "./pagination";

export type {
  ComboboxFilter,
  DateFilter,
  FeatureTableFilter,
  SelectFilter,
  ToggleFilter,
} from "./filter-bar";

/** A list endpoint: accepts the standard list query and returns a PaginatedResponse. */
export type FeatureTableEndpoint<TRow> = Endpoint<{
  query: object;
  response: PaginatedResponse<TRow>;
}>;

export interface FeatureTableProps<TRow> {
  endpoint: FeatureTableEndpoint<TRow>;
  columns: DataTableColumn<TRow>[];
  rowKey: (row: TRow) => string | number;
  rowActions?: (row: TRow) => RowAction[];
  /** Fixed extra query merged into every request (e.g. `{ memberId }`). */
  query?: Record<string, string | number | boolean | undefined>;
  /** Shown in the collapsible "Filters" panel under the search bar. */
  filters?: FeatureTableFilter[];
  searchable?: boolean;
  searchPlaceholder?: string;
  defaultSortBy?: string;
  defaultSortOrder?: SortOrder;
  defaultPageSize?: number;
  /** Mirror state to the URL search params (default) or keep it local. */
  syncWithUrl?: boolean;
  /** Rendered at the end of the search row (e.g. a "New book" button). */
  toolbar?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: TRow) => void;
}

interface TableState {
  page: number;
  limit: number;
  search: string;
  sortBy: string | undefined;
  sortOrder: SortOrder;
  filters: Record<string, string>;
}

const PAGE_SIZE_OPTIONS = [10, 20, 50];

function positiveInt(raw: string | null, fallback: number): number {
  const value = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function FeatureTableInner<TRow>({
  endpoint,
  columns,
  rowKey,
  rowActions,
  query,
  filters = [],
  searchable = true,
  searchPlaceholder,
  defaultSortBy,
  defaultSortOrder = "ASC",
  defaultPageSize = 20,
  syncWithUrl = true,
  toolbar,
  emptyTitle,
  emptyDescription,
  onRowClick,
}: FeatureTableProps<TRow>) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const filterDefaultValues = filterDefaults(filters);
  const defaults: TableState = {
    page: 1,
    limit: defaultPageSize,
    search: "",
    sortBy: defaultSortBy,
    sortOrder: defaultSortOrder,
    filters: filterDefaultValues,
  };
  const [localState, setLocalState] = useState<TableState>(defaults);

  function readUrlState(): TableState {
    const order = searchParams.get("sortOrder");
    const filterValues: Record<string, string> = {};
    for (const filter of filters) {
      // A present-but-empty param is an explicit "All" for a filter that has a default.
      const raw = searchParams.get(filter.key);
      const usable = raw !== null && (raw === "" || !filter.isValid || filter.isValid(raw));
      filterValues[filter.key] = usable ? raw : (filter.defaultValue ?? "");
    }
    return {
      page: positiveInt(searchParams.get("page"), 1),
      limit: positiveInt(searchParams.get("limit"), defaultPageSize),
      search: searchParams.get("search") ?? "",
      sortBy: searchParams.get("sortBy") ?? defaultSortBy,
      sortOrder: order === "ASC" || order === "DESC" ? order : defaultSortOrder,
      filters: filterValues,
    };
  }

  const state = syncWithUrl ? readUrlState() : localState;

  function update(patch: Partial<TableState>) {
    const next: TableState = { ...state, ...patch };
    if (!syncWithUrl) {
      setLocalState(next);
      return;
    }
    const params = new URLSearchParams(searchParams.toString());
    const set = (key: string, value: string | undefined) => {
      if (value) params.set(key, value);
      else params.delete(key);
    };
    set("page", next.page > 1 ? String(next.page) : undefined);
    set("limit", next.limit !== defaultPageSize ? String(next.limit) : undefined);
    set("search", next.search || undefined);
    const sortChanged = next.sortBy !== defaultSortBy || next.sortOrder !== defaultSortOrder;
    set("sortBy", sortChanged ? next.sortBy : undefined);
    set("sortOrder", sortChanged && next.sortBy ? next.sortOrder : undefined);
    for (const filter of filters) {
      const value = next.filters[filter.key] ?? "";
      if (value === (filter.defaultValue ?? "")) params.delete(filter.key);
      else params.set(filter.key, value);
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function setFilter(key: string, value: string) {
    update({ filters: { ...state.filters, [key]: value }, page: 1 });
  }

  const activeFilters: Record<string, string> = {};
  for (const [key, value] of Object.entries(state.filters)) if (value) activeFilters[key] = value;

  const result = useApiQuery(
    endpoint,
    {
      query: {
        ...query,
        page: state.page,
        limit: state.limit,
        search: state.search || undefined,
        sortBy: state.sortBy,
        sortOrder: state.sortBy ? state.sortOrder : undefined,
        ...activeFilters,
      },
    },
    { placeholderData: keepPreviousData },
  );

  const rows = result.data?.data ?? [];

  return (
    <div className="space-y-4">
      <FilterBar
        searchable={searchable}
        search={state.search}
        onSearchChange={(search) => update({ search, page: 1 })}
        searchPlaceholder={searchPlaceholder}
        filters={filters}
        values={state.filters}
        onFilterChange={setFilter}
        onClear={() => update({ filters: filterDefaultValues, search: "", page: 1 })}
        toolbar={toolbar}
      />

      <DataTable
        data={rows}
        columns={columns}
        rowKey={rowKey}
        rowActions={rowActions}
        sortBy={state.sortBy}
        sortOrder={state.sortOrder}
        onSortChange={(sortBy, sortOrder) => update({ sortBy, sortOrder, page: 1 })}
        loading={result.isFetching}
        error={result.error}
        onRetry={() => {
          void result.refetch();
        }}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
        onRowClick={onRowClick}
      />

      {result.data ? (
        <Pagination
          page={state.page}
          totalPages={result.data.totalPages}
          total={result.data.total}
          onPageChange={(page) => update({ page })}
          pageSize={state.limit}
          pageSizeOptions={
            PAGE_SIZE_OPTIONS.includes(state.limit)
              ? PAGE_SIZE_OPTIONS
              : [...PAGE_SIZE_OPTIONS, state.limit].sort((a, b) => a - b)
          }
          onPageSizeChange={(limit) => update({ limit, page: 1 })}
        />
      ) : null}
    </div>
  );
}

/**
 * Server-driven list table with the standard LMS layout: a full-width search bar, a "Filters" button
 * that expands a filter panel below it, the table, and the pagination footer. State is mirrored to
 * the URL by default. Adapted from the toolkit's FeatureTable.
 */
export function FeatureTable<TRow>(props: FeatureTableProps<TRow>) {
  return (
    <Suspense fallback={<DataTable data={[]} columns={props.columns} rowKey={props.rowKey} loading />}>
      <FeatureTableInner {...props} />
    </Suspense>
  );
}
