"use client";

import { Bookmark } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { IdText } from "@/components/shared/id-text";
import { NameList } from "@/components/shared/name-list";
import { Badge } from "@/components/ui/badge";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { booksApi } from "@/features/books/client/books.api";
import type { BookListItem } from "@/features/books/books.types";
import type { ReservationDto } from "@/features/reservations/reservations.types";
import { useEndpointOptions } from "@/lib/api-client/use-endpoint-options";

/** What the issue dialog needs to know about the chosen book. */
export interface BookChoice {
  id: number;
  title: string;
  isbn: string;
  authors: string;
  /** Null for a held book we only know from the reservation. */
  availableCopies: number | null;
  totalCopies: number | null;
  held: boolean;
}

const BOOK_QUERY = { availability: "available", sortBy: "title", sortOrder: "ASC" } as const;

function matches(reservation: ReservationDto, text: string): boolean {
  const needle = text.trim().toLowerCase();
  if (!needle) return true;
  return (
    reservation.book.title.toLowerCase().includes(needle) ||
    reservation.book.isbn.includes(needle.replace(/[\s-]/g, ""))
  );
}

/**
 * Server-side book search for the issue dialog (`availability=available`). Books the member holds a
 * READY reservation for are listed first and highlighted, even with no general availability.
 */
export function BookPicker({
  id,
  value,
  onChange,
  holds,
  disabled,
}: {
  id?: string;
  value: string;
  onChange: (book: BookChoice | null) => void;
  holds: readonly ReservationDto[];
  disabled?: boolean;
}) {
  const t = useTranslations("circulation.picker");
  const [search, setSearch] = useState("");
  const heldIds = useMemo(() => new Set(holds.map((hold) => hold.book.id)), [holds]);

  const heldBadge = useMemo(
    () => (
      <Badge variant="primary">
        <Bookmark aria-hidden="true" className="size-3" />
        {t("heldForMember")}
      </Badge>
    ),
    [t],
  );

  const toOption = useCallback(
    (book: BookListItem): ComboboxOption => ({
      value: String(book.id),
      label: book.title,
      description: (
        <span className="flex items-center gap-1.5">
          <span className="truncate">
            <NameList names={book.authors.map((author) => author.name)} empty={t("noAuthors")} />
          </span>
          <span aria-hidden="true">·</span>
          <IdText value={book.isbn} className="shrink-0" />
        </span>
      ),
      meta: (
        <Badge variant="success">
          {t("copies", { available: book.availableCopies, total: book.totalCopies })}
        </Badge>
      ),
    }),
    [t],
  );
  const combo = useEndpointOptions({ endpoint: booksApi.list, toOption, query: BOOK_QUERY });

  const heldOptions = useMemo<ComboboxOption[]>(
    () =>
      holds
        .filter((hold) => matches(hold, search))
        .map((hold) => ({
          value: String(hold.book.id),
          label: hold.book.title,
          description: (
            <span className="text-primary flex items-center gap-1.5">
              <span>{t("readyHold")}</span>
              <span aria-hidden="true">·</span>
              <IdText value={hold.book.isbn} className="shrink-0" />
            </span>
          ),
          meta: heldBadge,
        })),
    [holds, search, t, heldBadge],
  );
  const options = useMemo(
    () => [...heldOptions, ...combo.options.filter((option) => !heldIds.has(Number(option.value)))],
    [heldOptions, combo.options, heldIds],
  );

  function handleChange(next: string | string[]) {
    const bookId = Array.isArray(next) ? "" : next;
    if (!bookId) return onChange(null);
    const numeric = Number(bookId);
    const hold = holds.find((reservation) => reservation.book.id === numeric);
    const book = combo.items.find((item) => item.id === numeric);
    if (book) {
      return onChange({
        id: book.id,
        title: book.title,
        isbn: book.isbn,
        authors: book.authors.map((author) => author.name).join(", "),
        availableCopies: book.availableCopies,
        totalCopies: book.totalCopies,
        held: hold !== undefined,
      });
    }
    if (hold) {
      return onChange({
        id: hold.book.id,
        title: hold.book.title,
        isbn: hold.book.isbn,
        authors: "",
        availableCopies: null,
        totalCopies: null,
        held: true,
      });
    }
    onChange(null);
  }

  return (
    <>
      <Combobox
        id={id}
        value={value}
        onValueChange={handleChange}
        options={options}
        onSearchChange={(text) => {
          setSearch(text);
          combo.onSearchChange(text);
        }}
        loading={combo.loading && heldOptions.length === 0}
        errorMessage={combo.errorMessage}
        placeholder={t("bookPlaceholder")}
        searchPlaceholder={t("bookSearch")}
        emptyMessage={t("bookEmpty")}
        disabled={disabled}
        allowClear={false}
      />
    </>
  );
}
