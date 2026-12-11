"use client";

import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Delay before `onChange` fires while typing. Clearing fires immediately. */
  debounceMs?: number;
  className?: string;
  /** Accessible name of the clear button. Defaults to common.reset. */
  clearLabel?: string;
  "aria-label"?: string;
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  debounceMs = 300,
  className,
  clearLabel,
  "aria-label": ariaLabel,
}: SearchInputProps) {
  const t = useTranslations("common");
  const [draft, setDraft] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Adopt external changes (e.g. URL navigation) without an effect.
  if (value !== syncedValue) {
    setSyncedValue(value);
    setDraft(value);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  function schedule(next: string) {
    setDraft(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onChange(next), debounceMs);
  }

  function clear() {
    clearTimeout(timer.current);
    setDraft("");
    onChange("");
  }

  return (
    <div className={cn("relative w-full sm:max-w-xs", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground"
      />
      <input
        type="search"
        dir="auto"
        value={draft}
        onChange={(event) => schedule(event.target.value)}
        placeholder={placeholder ?? t("searchPlaceholder")}
        aria-label={ariaLabel ?? t("search")}
        className="h-10 w-full rounded-md border border-input bg-surface ps-9 pe-9 text-sm text-foreground placeholder:text-subtle-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:appearance-none"
      />
      {draft ? (
        <button
          type="button"
          onClick={clear}
          aria-label={clearLabel ?? t("reset")}
          className="absolute end-2 top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
