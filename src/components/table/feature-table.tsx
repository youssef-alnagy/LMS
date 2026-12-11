"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useId, useState, type ReactNode } from "react";
import { CONTROL_CLASS } from "@/components/forms/fields/field-styles";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { Select } from "@/components/ui/select";
import { useApiQuery, type Endpoint } from "@/lib/api-client";
import { useEndpointOptions, type UseEndpointOptionsInput } from "@/lib/api-client/use-endpoint-options";
import { cn } from "@/lib/utils";
import type { PaginatedResponse, SortOrder } from "@/types/api";
import { DataTable, type DataTableColumn, type RowAction } from "./data-table";
import { Pagination } from "./pagination";
import { SearchInput } from "./search-input";

interface FilterBase {
  /** Query-string key sent to the endpoint (and mirrored to the URL). */
  key: string;
  label: string;
}

/** Dropdown with an "All" entry. */
export interface SelectFilter extends FilterBase {
  type?: "select";
  options: { label: string; value: string }[];
}

/** Searchable dropdown: static `options`, or server-side search through `source`. */
export interface ComboboxFilter extends FilterBase {
  type: "combobox";
  options?: ComboboxOption[];
  // `any` is erased here on purpose: one filters array mixes sources of different item types.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  source?: UseEndpointOptionsInput<any>;
  placeholder?: string;
}

/** Calendar date ("YYYY-MM-DD"). `minKey` / `maxKey` link a from/to pair so the range stays valid. */
export interface DateFilter extends FilterBase {
  type: "date";
  minKey?: string;
  maxKey?: string;
}

/** Checkbox; sends `"true"` when checked and nothing otherwise. */
export interface ToggleFilter extends FilterBase {
  type: "toggle";
}

export type FeatureTableFilter = SelectFilter | ComboboxFilter | DateFilter | ToggleFilter;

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
  const t = useTranslations("table");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const panelId = useId();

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
  const activeFilterCount = filters.filter((filter) => Boolean(state.filters[filter.key])).length;
  // Opens by default when the page is loaded with filters applied (e.g. a shared link).
  const [filtersOpen, setFiltersOpen] = useState(activeFilterCount > 0);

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

  function setFilter(key: string, value: string) {
    update({ filters: { ...state.filters, [key]: value }, page: 1 });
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
  const hasFilters = filters.length > 0;
  const isClearable = activeFilterCount > 0 || state.search !== "";

  return (
    <div className="space-y-4">
      {searchable || hasFilters || toolbar ? (
        <div className="space-y-3">
          <div role="search" aria-label={t("filters")} className="flex flex-wrap items-center gap-3">
            {searchable ? (
              <SearchInput
                className="min-w-0 flex-1 basis-64 sm:max-w-none"
                value={state.search}
                onChange={(search) => update({ search, page: 1 })}
                placeholder={searchPlaceholder}
              />
            ) : null}
            {hasFilters ? (
              <Button
                type="button"
                variant={filtersOpen || activeFilterCount > 0 ? "secondary" : "outline"}
                onClick={() => setFiltersOpen((open) => !open)}
                aria-expanded={filtersOpen}
                aria-controls={panelId}
                className={cn(!searchable && "me-auto")}
              >
                <SlidersHorizontal aria-hidden="true" className="size-4" />
                {t("filters")}
                {activeFilterCount > 0 ? (
                  <span
                    className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums"
                    aria-label={t("activeFilters", { count: activeFilterCount })}
                  >
                    {activeFilterCount}
                  </span>
                ) : null}
                <ChevronDown
                  aria-hidden="true"
                  className={cn("size-4 transition-transform", filtersOpen && "rotate-180")}
                />
              </Button>
            ) : null}
            {isClearable && !filtersOpen ? (
              <Button variant="ghost" onClick={() => update({ filters: {}, search: "", page: 1 })}>
                {t("clearFilters")}
              </Button>
            ) : null}
            {toolbar ? <div className="ms-auto flex flex-wrap items-center gap-2">{toolbar}</div> : null}
          </div>

          {hasFilters ? (
            <section
              id={panelId}
              hidden={!filtersOpen}
              aria-label={t("filtersPanel")}
              className="rounded-lg border border-border bg-surface-muted/60 p-4"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {filters.map((filter) => (
                  <FilterControl
                    key={filter.key}
                    filter={filter}
                    value={state.filters[filter.key] ?? ""}
                    values={state.filters}
                    onChange={(value) => setFilter(filter.key, value)}
                  />
                ))}
              </div>
              {isClearable ? (
                <div className="mt-4 flex justify-end border-t border-border pt-3">
                  <Button variant="ghost" size="sm" onClick={() => update({ filters: {}, search: "", page: 1 })}>
                    {t("clearFilters")}
                  </Button>
                </div>
              ) : null}
            </section>
          ) : null}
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

function FilterControl({
  filter,
  value,
  values,
  onChange,
}: {
  filter: FeatureTableFilter;
  value: string;
  values: Record<string, string>;
  onChange: (value: string) => void;
}) {
  const id = useId();

  if (filter.type === "toggle") {
    return (
      <label className="flex h-full items-end gap-2 pb-2.5 text-sm text-foreground">
        <input
          type="checkbox"
          checked={value === "true"}
          onChange={(event) => onChange(event.target.checked ? "true" : "")}
          className="size-4 rounded border-input accent-primary"
        />
        {filter.label}
      </label>
    );
  }

  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-muted-foreground">
        {filter.label}
      </label>
      {filter.type === "date" ? (
        <input
          id={id}
          type="date"
          value={value}
          min={filter.minKey ? values[filter.minKey] || undefined : undefined}
          max={filter.maxKey ? values[filter.maxKey] || undefined : undefined}
          onChange={(event) => onChange(event.target.value)}
          className={cn(CONTROL_CLASS, "tabular-nums")}
        />
      ) : filter.type === "combobox" ? (
        <ComboboxFilterControl id={id} filter={filter} value={value} onChange={onChange} />
      ) : (
        <SelectFilterControl id={id} filter={filter} value={value} onChange={onChange} />
      )}
    </div>
  );
}

function SelectFilterControl({
  id,
  filter,
  value,
  onChange,
}: {
  id: string;
  filter: SelectFilter;
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("common");
  return <Select id={id} value={value} onValueChange={onChange} emptyOption={t("all")} options={filter.options} />;
}

function ComboboxFilterControl({
  id,
  filter,
  value,
  onChange,
}: {
  id: string;
  filter: ComboboxFilter;
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("common");
  const placeholder = filter.placeholder ?? t("all");
  if (filter.source) {
    return <EndpointComboboxFilter id={id} source={filter.source} placeholder={placeholder} value={value} onChange={onChange} />;
  }
  return (
    <Combobox
      id={id}
      value={value}
      onValueChange={(next) => onChange(typeof next === "string" ? next : "")}
      options={filter.options ?? []}
      placeholder={placeholder}
    />
  );
}

function EndpointComboboxFilter({
  id,
  source,
  placeholder,
  value,
  onChange,
}: {
  id: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  source: UseEndpointOptionsInput<any>;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { options, onSearchChange, loading, errorMessage } = useEndpointOptions(source);
  return (
    <Combobox
      id={id}
      value={value}
      onValueChange={(next) => onChange(typeof next === "string" ? next : "")}
      options={options}
      onSearchChange={onSearchChange}
      loading={loading}
      errorMessage={errorMessage}
      placeholder={placeholder}
    />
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
