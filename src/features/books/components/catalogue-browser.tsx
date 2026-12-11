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

const PAGE_SIZES = [12, 24, 48];
const SORT_FIELDS = ["title", "publicationYear"] as const;
type SortField = (typeof SORT_FIELDS)[number];
type Availability = "available" | "unavailable";
type SortOrder = "ASC" | "DESC";

interface CatalogueState {
  page: number;
  limit: number;
  search: string;
  categoryId: string;
  language: BookLanguage | "";
  availability: Availability | "";
  sortBy: SortField;
  sortOrder: SortOrder;
}

function pick<T extends string>(allowed: readonly T[], value: string | null): T | undefined {
  return allowed.find((candidate) => candidate === value);
}

function GridSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-44 w-full rounded-lg" />
      ))}
    </div>
  );
}

/** Public catalogue (FR-14…17): search, filters, sort and pagination mirrored to the URL. Works signed out. */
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
    availability:
      pick(["available", "unavailable"] as const, searchParams.get("availability")) ?? "",
    sortBy: pick(SORT_FIELDS, searchParams.get("sortBy")) ?? "title",
    sortOrder: searchParams.get("sortOrder") === "DESC" ? "DESC" : "ASC",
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
    set("sortBy", next.sortBy !== "title" ? next.sortBy : undefined);
    set("sortOrder", next.sortOrder !== "ASC" ? next.sortOrder : undefined);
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
      key: "sortBy",
      label: t("sortBy"),
      defaultValue: "title",
      emptyOption: false,
      excludeFromCount: true,
      options: [
        { value: "title", label: t("sortTitle") },
        { value: "publicationYear", label: t("sortYear") },
      ],
    },
    {
      key: "sortOrder",
      label: t("order"),
      defaultValue: "ASC",
      emptyOption: false,
      excludeFromCount: true,
      options: [
        { value: "ASC", label: t("orderAsc") },
        { value: "DESC", label: t("orderDesc") },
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
      case "sortBy":
        update({ sortBy: pick(SORT_FIELDS, value) ?? "title" });
        break;
      case "sortOrder":
        update({ sortOrder: value === "DESC" ? "DESC" : "ASC" });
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
        sortBy: state.sortBy,
        sortOrder: state.sortOrder,
      },
    },
    { placeholderData: keepPreviousData },
  );

  const books = result.data?.data ?? [];
  const hasFilters = Boolean(
    state.search || state.categoryId || state.language || state.availability,
  );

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
            <Button
              variant="outline"
              onClick={() => update({ search: "", categoryId: "", language: "", availability: "" })}
            >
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
          "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
          result.isFetching && "opacity-70 transition-opacity",
        )}
        aria-busy={result.isFetching || undefined}
      >
        {books.map((book) => (
          <li key={book.id}>
            <BookCard book={book} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="space-y-6">
      <FilterBar
        search={state.search}
        onSearchChange={(search) => update({ search })}
        searchPlaceholder={t("searchPlaceholder")}
        searchLabel={t("searchLabel")}
        filters={filters}
        panelColumns={5}
        values={{
          categoryId: state.categoryId,
          language: state.language,
          availability: state.availability,
          sortBy: state.sortBy,
          sortOrder: state.sortOrder,
        }}
        onFilterChange={changeFilter}
        onClear={() =>
          update({ search: "", categoryId: "", language: "", availability: "", sortBy: "title", sortOrder: "ASC" })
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
  );
}
