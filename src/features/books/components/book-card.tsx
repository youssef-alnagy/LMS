"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { BookListItem } from "../books.types";
import { useBookLanguageLabel } from "../hooks/use-book-language-options";
import { BookAvailability } from "./book-availability";
import { BookCover } from "./book-cover";

export interface BookCardProps {
  book: BookListItem;
  /** "grid" is the catalogue card; "compact" is the cover-led card used in the related-books rows. */
  variant?: "grid" | "compact";
  priority?: boolean;
}

/**
 * One book. The whole card is a single link to the details page (the title link is stretched over
 * the card), so it contains no nested interactive elements.
 */
export function BookCard({ book, variant = "grid", priority = false }: BookCardProps) {
  const t = useTranslations("catalogue");
  const format = useFormatter();
  const languageLabel = useBookLanguageLabel();
  const authors = format.list(
    book.authors.map((author) => author.name),
    { type: "conjunction", style: "long" },
  );
  const compact = variant === "compact";

  return (
    <article
      className={cn(
        "group border-border bg-surface shadow-card relative flex h-full flex-col rounded-xl border transition duration-200",
        "hover:border-border-strong hover:shadow-popover hover:-translate-y-0.5 focus-within:ring-ring focus-within:ring-2",
        compact ? "gap-3 p-3" : "gap-4 p-3 sm:p-4",
      )}
    >
      <div className="bg-surface-muted rounded-lg px-[14%] py-4 transition-colors group-hover:bg-primary-soft/60">
        <BookCover
          book={book}
          priority={priority}
          sizes={compact ? "160px" : "(min-width: 1280px) 180px, (min-width: 640px) 25vw, 40vw"}
          className="transition-transform duration-200 group-hover:scale-[1.03]"
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="text-primary text-[0.6875rem] font-semibold tracking-wide uppercase rtl:tracking-normal">
          <span dir="auto">{book.category.name}</span>
        </p>
        <h3 className="text-foreground text-[0.9375rem] leading-snug font-semibold ltr:font-serif">
          <Link
            href={`/books/${book.id}`}
            title={book.title}
            className="line-clamp-2 after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none"
          >
            <span dir="auto">{book.title}</span>
          </Link>
        </h3>
        <p className="text-muted-foreground line-clamp-2 text-sm">
          <bdi>{t("authorsLabel", { authors })}</bdi>
        </p>
        <p className="text-subtle-foreground flex flex-wrap items-center gap-x-1.5 text-xs">
          {book.publicationYear ? (
            <>
              <span dir="ltr" className="tabular-nums">
                {book.publicationYear}
              </span>
              <span aria-hidden="true">·</span>
            </>
          ) : null}
          <span>{languageLabel(book.language)}</span>
        </p>
        {!compact && book.excerpt ? (
          <p dir="auto" className="text-muted-foreground mt-0.5 line-clamp-3 text-[0.8125rem] leading-relaxed max-sm:hidden">
            {book.excerpt}
          </p>
        ) : null}
      </div>

      <div className="border-border border-t pt-2.5">
        <BookAvailability book={book} compact={compact} />
      </div>
    </article>
  );
}
