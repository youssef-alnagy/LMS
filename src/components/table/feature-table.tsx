"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useApiQuery, type Endpoint } from "@/lib/api-client";
import type { PaginatedResponse, SortOrder } from "@/types/api";
import { DataTable, type DataTableColumn, type RowAction } from "./data-table";
import { Pagination } from "./pagination";
import { SearchInput } from "./search-input";

export interface FeatureTableFilter {
  key: string;
  label: string;
  options: { label: string; value: string }[];
}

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
  filters?: FeatureTableFilter[];
  searchable?: boolean;
  searchPlaceholder?: string;
  defaultSortBy?: string;
  defaultSortOrder?: SortOrder;
  defaultPageSize?: number;
  /** Mirror state to the URL search params (default) or keep it local. */
  syncWithUrl?: boolean;
  /** Rendered at the end of the toolbar (e.g. a "New book" button). */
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
  const t = useTranslations("table");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const defaults: TableState = {
    page: 1,
    limit: defaultPageSize,
    search: "",
    sortBy: defaultSortBy,
    sortOrder: defaultSortOrder,
    filters: {},
  };
  const [localState, setLocalState] = useState<TableState>(defaults);

  function readUrlState(): TableState {
    const order = searchParams.get("sortOrder");
    const filterValues: Record<string, string> = {};
    for (const filter of filters) {
      const value = searchParams.get(filter.key);
      if (value) filterValues[filter.key] = value;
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
    for (const filter of filters) set(filter.key, next.filters[filter.key]);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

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
        ...state.filters,
      },
    },
    { placeholderData: keepPreviousData },
  );

  const rows = result.data?.data ?? [];
  const hasActiveFilters = Object.values(state.filters).some(Boolean) || state.search !== "";

  return (
    <div className="space-y-4">
      {searchable || filters.length > 0 || toolbar ? (
        <div role="search" aria-label={t("filters")} className="flex flex-wrap items-center gap-3">
          {searchable ? (
            <SearchInput
              value={state.search}
              onChange={(search) => update({ search, page: 1 })}
              placeholder={searchPlaceholder}
            />
          ) : null}
          {filters.map((filter) => (
            <FilterSelect
              key={filter.key}
              filter={filter}
              value={state.filters[filter.key] ?? ""}
              onChange={(value) =>
                update({ filters: { ...state.filters, [filter.key]: value }, page: 1 })
              }
            />
          ))}
          {hasActiveFilters ? (
            <Button variant="ghost" size="sm" onClick={() => update({ filters: {}, search: "", page: 1 })}>
              {t("clearFilters")}
            </Button>
          ) : null}
          {toolbar ? <div className="ms-auto flex items-center gap-2">{toolbar}</div> : null}
        </div>
      ) : null}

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
          pageSizeOptions={PAGE_SIZE_OPTIONS.includes(state.limit) ? PAGE_SIZE_OPTIONS : [...PAGE_SIZE_OPTIONS, state.limit].sort((a, b) => a - b)}
          onPageSizeChange={(limit) => update({ limit, page: 1 })}
        />
      ) : null}
    </div>
  );
}

function FilterSelect({
  filter,
  value,
  onChange,
}: {
  filter: FeatureTableFilter;
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("common");
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">{filter.label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 rounded-md border border-input bg-surface px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="">{t("all")}</option>
        {filter.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Server-driven list table: paging, search, sort and filters, optionally mirrored to the URL. */
export function FeatureTable<TRow>(props: FeatureTableProps<TRow>) {
  return (
    <Suspense
      fallback={<DataTable data={[]} columns={props.columns} rowKey={props.rowKey} loading />}
    >
      <FeatureTableInner {...props} />
    </Suspense>
  );
}
