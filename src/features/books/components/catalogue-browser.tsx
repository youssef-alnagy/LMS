"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { SearchX } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { FilterBar, type FeatureTableFilter } from "@/components/table/filter-bar";
import { Pagination } from "@/components/table/pagination";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { BOOK_LANGUAGES, type BookLanguage } from "@/constants/book-languages";
import { useCategoryOptions } from "@/features/categories/hooks/use-category-options";
import { useApiQuery } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { booksApi } from "../client/books.api";
import { useBookLanguageOptions } from "../hooks/use-book-language-options";
import { BookCard } from "./book-card";
import { CatalogueSearch } from "./catalogue-search";

const PAGE_SIZES = [12, 24, 48];
type Availability = "available" | "unavailable";

/** The sort choices offered to readers, each mapped to an API `sortBy` + `sortOrder`. */
const SORTS = {
  title: { sortBy: "title", sortOrder: "ASC" },
  titleDesc: { sortBy: "title", sortOrder: "DESC" },
  added: { sortBy: "createdAt", sortOrder: "DESC" },
  year: { sortBy: "publicationYear", sortOrder: "DESC" },
} as const;
type SortKey = keyof typeof SORTS;
const SORT_KEYS = Object.keys(SORTS) as SortKey[];

interface CatalogueState {
  page: number;
  limit: number;
  search: string;
  categoryId: string;
  language: BookLanguage | "";
  availability: Availability | "";
  sort: SortKey;
}

function pick<T extends string>(allowed: readonly T[], value: string | null): T | undefined {
  return allowed.find((candidate) => candidate === value);
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="border-border bg-surface space-y-3 rounded-xl border p-4">
          <Skeleton className="aspect-[2/3] w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

/** Public catalogue (FR-14…17): search with suggestions, category chips, filters, sort and pagination mirrored to the URL. Works signed out. */
export function CatalogueBrowser() {
  const t = useTranslations("catalogue");
  const tt = useTranslations("table");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const categories = useCategoryOptions();
  const languages = useBookLanguageOptions();

  const pageParam = Number.parseInt(searchParams.get("page") ?? "", 10);
  const state: CatalogueState = {
    page: Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1,
    limit: PAGE_SIZES.find((size) => size === Number(searchParams.get("limit"))) ?? PAGE_SIZES[0]!,
    search: searchParams.get("search") ?? "",
    categoryId: searchParams.get("categoryId") ?? "",
    language: pick(BOOK_LANGUAGES, searchParams.get("language")) ?? "",
    availability: pick(["available", "unavailable"] as const, searchParams.get("availability")) ?? "",
    sort: pick(SORT_KEYS, searchParams.get("sort")) ?? "title",
  };

  function update(patch: Partial<CatalogueState>) {
    const next = { ...state, page: 1, ...patch };
    const params = new URLSearchParams();
    const set = (key: string, value: string | undefined) => {
      if (value) params.set(key, value);
    };
    set("search", next.search);
    set("categoryId", next.categoryId);
    set("language", next.language);
    set("availability", next.availability);
    set("sort", next.sort !== "title" ? next.sort : undefined);
    set("limit", next.limit !== PAGE_SIZES[0] ? String(next.limit) : undefined);
    set("page", next.page > 1 ? String(next.page) : undefined);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const filters: FeatureTableFilter[] = [
    {
      key: "categoryId",
      label: t("category"),
      type: "combobox",
      options: categories.options,
      placeholder: t("allCategories"),
    },
    { key: "language", label: t("language"), options: languages, emptyOption: t("allLanguages") },
    {
      key: "availability",
      label: t("availability"),
      emptyOption: t("allAvailability"),
      options: [
        { value: "available", label: t("availableOnly") },
        { value: "unavailable", label: t("unavailableOnly") },
      ],
    },
    {
      key: "sort",
      label: t("sortBy"),
      defaultValue: "title",
      emptyOption: false,
      excludeFromCount: true,
      options: [
        { value: "title", label: t("sort.title") },
        { value: "titleDesc", label: t("sort.titleDesc") },
        { value: "added", label: t("sort.added") },
        { value: "year", label: t("sort.year") },
      ],
    },
  ];

  function changeFilter(key: string, value: string) {
    switch (key) {
      case "categoryId":
        update({ categoryId: value });
        break;
      case "language":
        update({ language: pick(BOOK_LANGUAGES, value) ?? "" });
        break;
      case "availability":
        update({ availability: pick(["available", "unavailable"] as const, value) ?? "" });
        break;
      case "sort":
        update({ sort: pick(SORT_KEYS, value) ?? "title" });
        break;
    }
  }

  const result = useApiQuery(
    booksApi.list,
    {
      query: {
        page: state.page,
        limit: state.limit,
        search: state.search || undefined,
        categoryId: state.categoryId || undefined,
        language: state.language || undefined,
        availability: state.availability || undefined,
        ...SORTS[state.sort],
      },
    },
    { placeholderData: keepPreviousData },
  );

  const books = result.data?.data ?? [];
  const hasFilters = Boolean(state.search || state.categoryId || state.language || state.availability);
  const clearAll = () =>
    update({ search: "", categoryId: "", language: "", availability: "", sort: "title" });

  let content: ReactNode;
  if (result.isLoading) {
    content = <GridSkeleton />;
  } else if (result.error && books.length === 0) {
    content = <ErrorState title={t("loadError")} onRetry={() => void result.refetch()} />;
  } else if (books.length === 0) {
    content = (
      <EmptyState
        icon={<SearchX />}
        title={t("emptyTitle")}
        description={t("emptyDescription")}
        action={
          hasFilters ? (
            <Button variant="outline" onClick={clearAll}>
              {tt("clearFilters")}
            </Button>
          ) : undefined
        }
      />
    );
  } else {
    content = (
      <ul
        aria-label={t("listLabel")}
        className={cn(
          "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4",
          result.isFetching && "opacity-70 transition-opacity",
        )}
        aria-busy={result.isFetching || undefined}
      >
        {books.map((book, index) => (
          <li key={book.id}>
            <BookCard book={book} priority={index < 4} />
          </li>
        ))}
      </ul>
    );
  }

  const chips = [{ value: "", label: t("allCategories") }, ...categories.options];

  return (
    <>
      <section className="border-border from-primary-soft/70 to-background border-b bg-gradient-to-b">
        <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <div className="mx-auto max-w-2xl space-y-2 text-center">
            <h1 className="text-foreground text-3xl font-semibold tracking-tight text-balance sm:text-4xl ltr:font-serif">
              {t("title")}
            </h1>
            <p className="text-muted-foreground text-base text-pretty">{t("subtitle")}</p>
          </div>
          <div className="mx-auto max-w-2xl">
            <CatalogueSearch value={state.search} onSearch={(search) => update({ search })} />
          </div>
          <nav aria-label={t("browseByCategory")} className="-mx-4 sm:mx-0">
            <ul className="flex gap-2 overflow-x-auto px-4 pb-1 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0">
              {chips.map((chip) => {
                const selected = state.categoryId === chip.value;
                return (
                  <li key={chip.value || "all"} className="shrink-0">
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => update({ categoryId: chip.value })}
                      dir="auto"
                      className={cn(
                        "focus-visible:ring-ring rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-surface text-foreground hover:border-border-strong hover:bg-surface-muted",
                      )}
                    >
                      {chip.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <FilterBar
          searchable={false}
          filters={filters}
          panelColumns={4}
          values={{
            categoryId: state.categoryId,
            language: state.language,
            availability: state.availability,
            sort: state.sort,
          }}
          onFilterChange={changeFilter}
          onClear={clearAll}
          searchActive={Boolean(state.search)}
          toolbar={
            result.data ? (
              <p role="status" className="text-muted-foreground text-sm">
                {state.search
                  ? t("resultsFor", { count: result.data.total, query: state.search })
                  : t("resultsCount", { count: result.data.total })}
              </p>
            ) : null
          }
        />

        {content}

        {result.data && result.data.total > 0 ? (
          <Pagination
            page={state.page}
            totalPages={result.data.totalPages}
            total={result.data.total}
            onPageChange={(page) => update({ page })}
            pageSize={state.limit}
            pageSizeOptions={PAGE_SIZES}
            onPageSizeChange={(limit) => update({ limit })}
          />
        ) : null}
      </div>
    </>
  );
}
