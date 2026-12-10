"use client";

import { useFormatter, useTranslations } from "next-intl";
import { BookAvailabilityBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import type { BookListItem } from "../books.types";
import { useBookLanguageLabel } from "../hooks/use-book-language-options";

/** One catalogue entry: title, authors, category, language, year and availability. */
export function BookCard({ book }: { book: BookListItem }) {
  const t = useTranslations("catalogue");
  const format = useFormatter();
  const languageLabel = useBookLanguageLabel();
  const authors = format.list(
    book.authors.map((author) => author.name),
    { type: "conjunction", style: "long" },
  );

  return (
    <Card className="focus-within:ring-ring hover:shadow-popover relative flex h-full flex-col gap-3 p-5 transition-shadow focus-within:ring-2">
      <div className="flex-1 space-y-1.5">
        <h2 className="text-foreground text-base leading-snug font-semibold">
          <Link
            href={`/books/${book.id}`}
            className="hover:text-primary after:absolute after:inset-0 focus-visible:outline-none"
          >
            {book.title}
          </Link>
        </h2>
        <p className="text-muted-foreground text-sm">{t("authorsLabel", { authors })}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="primary">{book.category.name}</Badge>
        <Badge variant="neutral">{languageLabel(book.language)}</Badge>
        {book.publicationYear ? (
          <Badge variant="neutral">
            <span dir="ltr" className="tabular-nums">
              {book.publicationYear}
            </span>
          </Badge>
        ) : null}
      </div>
      <div className="border-border flex items-center justify-between gap-2 border-t pt-3">
        <span className="text-muted-foreground text-xs">
          {t("copiesSummary", { available: book.availableCopies, total: book.totalCopies })}
        </span>
        <BookAvailabilityBadge available={book.isAvailable} archived={book.archived} />
      </div>
    </Card>
  );
}
