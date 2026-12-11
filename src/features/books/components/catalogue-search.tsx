"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { useTranslations, useFormatter } from "next-intl";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useRouter } from "@/i18n/navigation";
import { useApiQuery } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { booksApi } from "../client/books.api";
import { BookCover } from "./book-cover";

const MIN_CHARS = 2;
const DEBOUNCE_MS = 250;

/**
 * The catalogue's prominent search: a large field with debounced suggestions (top matches with a
 * small cover). Follows the ARIA combobox pattern: arrows move through the list, Enter opens the
 * highlighted book or runs the full search, Escape closes.
 */
export function CatalogueSearch({
  value,
  onSearch,
}: {
  value: string;
  onSearch: (text: string) => void;
}) {
  const t = useTranslations("catalogue.search");
  const format = useFormatter();
  const router = useRouter();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  // Adopt external changes (URL navigation, "clear filters") without an effect.
  if (value !== syncedValue) {
    setSyncedValue(value);
    setDraft(value);
  }

  useEffect(() => {
    const text = draft.trim();
    const timer = setTimeout(() => setDebounced(text.length >= MIN_CHARS ? text : ""), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [draft]);

  const query = useApiQuery(
    booksApi.list,
    { query: { search: debounced, limit: 6, sortBy: "title", sortOrder: "ASC" } },
    { enabled: debounced !== "", placeholderData: keepPreviousData, staleTime: 30_000 },
  );
  const suggestions = debounced !== "" && draft.trim() === debounced ? (query.data?.data ?? []) : [];
  const showList = open && draft.trim().length >= MIN_CHARS;
  const fullSearchIndex = suggestions.length; // the trailing "See all results" row
  const optionId = (index: number) => `${listId}-${index}`;

  function close() {
    setOpen(false);
    setActive(-1);
  }

  function submit() {
    close();
    onSearch(draft.trim());
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const rows = suggestions.length + 1;
    if (event.key === "ArrowDown" && showList) {
      event.preventDefault();
      setActive((current) => (current + 1) % rows);
    } else if (event.key === "ArrowUp" && showList) {
      event.preventDefault();
      setActive((current) => (current <= 0 ? rows - 1 : current - 1));
    } else if (event.key === "Escape") {
      close();
    } else if (event.key === "Enter") {
      event.preventDefault();
      const book = showList && active >= 0 && active < suggestions.length ? suggestions[active] : undefined;
      if (book) {
        close();
        router.push(`/books/${book.id}`);
      } else {
        submit();
      }
    }
  }

  return (
    <div
      ref={rootRef}
      className="relative w-full"
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node | null)) close();
      }}
    >
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="border-input bg-surface shadow-popover focus-within:ring-ring flex items-center gap-2 rounded-xl border p-1.5 focus-within:ring-2"
      >
        <Search aria-hidden="true" className="text-subtle-foreground ms-3 size-5 shrink-0" />
        <input
          type="text"
          role="combobox"
          aria-label={t("label")}
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={showList ? listId : undefined}
          aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
          autoComplete="off"
          enterKeyHint="search"
          value={draft}
          placeholder={t("placeholder")}
          onChange={(event) => {
            setDraft(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="text-foreground placeholder:text-subtle-foreground h-11 min-w-0 flex-1 bg-transparent px-1 text-base focus:outline-none"
        />
        {draft ? (
          <button
            type="button"
            aria-label={t("clear")}
            onClick={() => {
              setDraft("");
              close();
              if (value) onSearch("");
            }}
            className="text-muted-foreground hover:bg-surface-muted hover:text-foreground focus-visible:ring-ring rounded-md p-2 focus-visible:ring-2 focus-visible:outline-none"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        ) : null}
        <Button type="submit" size="lg" className="shrink-0">
          <span className="hidden sm:inline">{t("submit")}</span>
          <Search aria-hidden="true" className="size-4 sm:hidden" />
          <span className="sr-only sm:hidden">{t("submit")}</span>
        </Button>
      </form>

      {showList ? (
        <div className="border-border bg-surface shadow-popover absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-xl border">
          <ul id={listId} role="listbox" aria-label={t("suggestions")}>
            {suggestions.map((book, index) => (
              <li
                key={book.id}
                id={optionId(index)}
                role="option"
                aria-selected={active === index}
                onMouseEnter={() => setActive(index)}
                // mousedown (not click) so the input keeps focus until we navigate.
                onMouseDown={(event) => {
                  event.preventDefault();
                  close();
                  router.push(`/books/${book.id}`);
                }}
                className={cn(
                  "flex cursor-pointer items-center gap-3 px-3 py-2",
                  active === index && "bg-primary-soft",
                )}
              >
                <BookCover book={book} size="thumb" sizes="40px" className="w-10 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span dir="auto" className="text-foreground block truncate text-sm font-medium">
                    {book.title}
                  </span>
                  <span dir="auto" className="text-muted-foreground block truncate text-xs">
                    {format.list(
                      book.authors.map((author) => author.name),
                      { type: "unit", style: "narrow" },
                    )}
                  </span>
                </span>
                <span className="text-subtle-foreground shrink-0 text-xs" dir="auto">
                  {book.category.name}
                </span>
              </li>
            ))}
            {query.isFetching && suggestions.length === 0 ? (
              <li role="presentation" className="text-muted-foreground flex items-center gap-2 px-4 py-3 text-sm">
                <Spinner size="sm" />
                {t("searching")}
              </li>
            ) : null}
            {!query.isFetching && debounced !== "" && suggestions.length === 0 && draft.trim() === debounced ? (
              <li role="presentation" className="text-muted-foreground px-4 py-3 text-sm">
                {t("noMatches")}
              </li>
            ) : null}
            <li
              id={optionId(fullSearchIndex)}
              role="option"
              aria-selected={active === fullSearchIndex}
              onMouseEnter={() => setActive(fullSearchIndex)}
              onMouseDown={(event) => {
                event.preventDefault();
                submit();
              }}
              className={cn(
                "text-primary border-border flex cursor-pointer items-center gap-2 border-t px-4 py-2.5 text-sm font-medium",
                active === fullSearchIndex && "bg-primary-soft",
              )}
            >
              <Search aria-hidden="true" className="size-4" />
              <span dir="auto">{t("seeAll", { query: draft.trim() })}</span>
            </li>
          </ul>
        </div>
      ) : null}
    </div>
  );
}
