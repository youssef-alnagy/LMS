"use client";

import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";
import { CONTROL_CLASS } from "@/components/forms/fields/field-styles";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { Select } from "@/components/ui/select";
import { useEndpointOptions, type UseEndpointOptionsInput } from "@/lib/api-client/use-endpoint-options";
import { cn } from "@/lib/utils";
import { SearchInput } from "./search-input";

interface FilterBase {
  /** Query-string key sent to the endpoint (and mirrored to the URL). */
  key: string;
  label: string;
  /**
   * Value used when the user has not chosen one (e.g. the fines desk opens on "UNPAID"). Picking the
   * empty option ("All") is remembered as an explicit empty value, so the default is not re-applied.
   */
  defaultValue?: string;
  /** Values read from the URL that fail this check are ignored (treated as unset). */
  isValid?: (value: string) => boolean;
  /** Not counted in the badge of the Filters button (e.g. sort controls, which are not restrictions). */
  excludeFromCount?: boolean;
}

/** Dropdown with an "All" entry. */
export interface SelectFilter extends FilterBase {
  type?: "select";
  options: { label: string; value: string }[];
  /** Label of the empty entry (default "All"); `false` removes it for controls that always have a value. */
  emptyOption?: string | false;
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

/** Effective filter values: `defaultValue` for the keys that are not set. */
export function filterDefaults(filters: readonly FeatureTableFilter[]): Record<string, string> {
  const values: Record<string, string> = {};
  for (const filter of filters) values[filter.key] = filter.defaultValue ?? "";
  return values;
}

/** Number of filters that currently restrict the list (shown as the badge on the Filters button). */
export function countActiveFilters(filters: readonly FeatureTableFilter[], values: Record<string, string>): number {
  return filters.filter((filter) => !filter.excludeFromCount && Boolean(values[filter.key])).length;
}

/** True when any filter differs from its default, i.e. "Clear filters" would change something. */
export function hasModifiedFilters(filters: readonly FeatureTableFilter[], values: Record<string, string>): boolean {
  return filters.some((filter) => (values[filter.key] ?? "") !== (filter.defaultValue ?? ""));
}

export interface FilterBarProps {
  searchable?: boolean;
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  searchLabel?: string;
  filters?: readonly FeatureTableFilter[];
  values?: Record<string, string>;
  onFilterChange?: (key: string, value: string) => void;
  /** Resets the search and every filter to its default. */
  onClear?: () => void;
  /** Whether the search text is set (so "Clear filters" is offered even without filters). */
  searchActive?: boolean;
  /** Rendered at the end of the search row (e.g. a "New book" button). */
  toolbar?: ReactNode;
  /** Columns of the filter panel on large screens (default 4). */
  panelColumns?: 3 | 4 | 5;
  className?: string;
}

const PANEL_COLUMNS = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5" } as const;

/**
 * The standard LMS list header: a full-width search bar, a "Filters" button that expands a panel
 * with every filter, and optional toolbar actions. Used by `FeatureTable` and by the card/list
 * views (catalogue, notifications) so every list looks and behaves the same.
 */
export function FilterBar({
  searchable = true,
  search = "",
  onSearchChange,
  searchPlaceholder,
  searchLabel,
  filters = [],
  values = {},
  onFilterChange,
  onClear,
  searchActive,
  toolbar,
  panelColumns = 4,
  className,
}: FilterBarProps) {
  const t = useTranslations("table");
  const panelId = useId();
  const activeCount = countActiveFilters(filters, values);
  // Opens by default when the page is loaded with filters applied (e.g. a shared link).
  const [open, setOpen] = useState(hasModifiedFilters(filters, values));
  const hasFilters = filters.length > 0;
  const isClearable = hasModifiedFilters(filters, values) || (searchActive ?? search !== "");

  if (!searchable && !hasFilters && !toolbar) return null;

  return (
    <div className={cn("space-y-3", className)}>
      <div role="search" aria-label={t("filters")} className="flex flex-wrap items-center gap-3">
        {searchable ? (
          <SearchInput
            className="min-w-0 flex-1 basis-64 sm:max-w-none"
            value={search}
            onChange={(next) => onSearchChange?.(next)}
            placeholder={searchPlaceholder}
            aria-label={searchLabel}
          />
        ) : null}
        {hasFilters ? (
          <Button
            type="button"
            variant={open || activeCount > 0 ? "secondary" : "outline"}
            onClick={() => setOpen((current) => !current)}
            aria-expanded={open}
            aria-controls={panelId}
            className={cn(!searchable && "me-auto")}
          >
            <SlidersHorizontal aria-hidden="true" className="size-4" />
            {t("filters")}
            {activeCount > 0 ? (
              <span
                className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums"
                aria-label={t("activeFilters", { count: activeCount })}
              >
                {activeCount}
              </span>
            ) : null}
            <ChevronDown aria-hidden="true" className={cn("size-4 transition-transform", open && "rotate-180")} />
          </Button>
        ) : null}
        {isClearable && !open && onClear ? (
          <Button variant="ghost" onClick={onClear}>
            {t("clearFilters")}
          </Button>
        ) : null}
        {toolbar ? <div className="ms-auto flex flex-wrap items-center gap-2">{toolbar}</div> : null}
      </div>

      {hasFilters ? (
        <section
          id={panelId}
          hidden={!open}
          aria-label={t("filtersPanel")}
          className="rounded-lg border border-border bg-surface-muted/60 p-4"
        >
          <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2", PANEL_COLUMNS[panelColumns])}>
            {filters.map((filter) => (
              <FilterControl
                key={filter.key}
                filter={filter}
                value={values[filter.key] ?? ""}
                values={values}
                onChange={(value) => onFilterChange?.(filter.key, value)}
              />
            ))}
          </div>
          {isClearable && onClear ? (
            <div className="mt-4 flex justify-end border-t border-border pt-3">
              <Button variant="ghost" size="sm" onClick={onClear}>
                {t("clearFilters")}
              </Button>
            </div>
          ) : null}
        </section>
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
  const emptyOption = filter.emptyOption === false ? undefined : (filter.emptyOption ?? t("all"));
  return <Select id={id} value={value} onValueChange={onChange} emptyOption={emptyOption} options={filter.options} />;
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
    return (
      <EndpointComboboxFilter id={id} source={filter.source} placeholder={placeholder} value={value} onChange={onChange} />
    );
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
