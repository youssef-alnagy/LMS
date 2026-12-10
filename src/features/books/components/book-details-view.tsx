"use client";

import { ArrowLeft } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { IdText } from "@/components/shared/id-text";
import { BookAvailabilityBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { UserRole } from "@/enums";
import { ReserveBookAction } from "@/features/reservations/components/reserve-book-action";
import { Link } from "@/i18n/navigation";
import type { BookDetails } from "../books.types";
import { useBookLanguageLabel } from "../hooks/use-book-language-options";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted-foreground text-xs font-medium">{label}</dt>
      <dd className="text-foreground text-sm">{children}</dd>
    </div>
  );
}

function BackLink() {
  const t = useTranslations("books.details");
  return (
    <Button asChild variant="ghost" size="sm" className="-ms-3">
      <Link href="/">
        <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t("back")}
      </Link>
    </Button>
  );
}

/**
 * Public book details (FR-15): all data, copy counts, availability and the reservation queue length,
 * plus the Reserve action for members (FR-27). `viewerRole` is null for visitors.
 */
export function BookDetailsView({
  book,
  viewerRole = null,
}: {
  book: BookDetails;
  viewerRole?: UserRole | null;
}) {
  const t = useTranslations("books.details");
  const format = useFormatter();
  const languageLabel = useBookLanguageLabel();
  const authors = format.list(
    book.authors.map((author) => author.name),
    { type: "conjunction", style: "long" },
  );

  return (
    <article className="space-y-6">
      <BackLink />
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">{book.category.name}</Badge>
          <BookAvailabilityBadge available={book.isAvailable} archived={book.archived} />
        </div>
        <h1 className="text-foreground text-3xl font-semibold tracking-tight">{book.title}</h1>
        <p className="text-muted-foreground text-lg">{authors}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>{t("description")}</CardTitle>
            </CardHeader>
            <CardContent>
              {book.description ? (
                <p className="text-foreground text-sm leading-relaxed whitespace-pre-line">
                  {book.description}
                </p>
              ) : (
                <p className="text-muted-foreground text-sm">{t("noDescription")}</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardContent className="space-y-4 pt-6">
              <div className="space-y-1">
                <p className="text-muted-foreground text-sm font-medium">{t("copies")}</p>
                <p className="text-foreground text-lg font-semibold">
                  {t("copiesValue", { available: book.availableCopies, total: book.totalCopies })}
                </p>
                {book.queueLength > 0 ? (
                  <p className="text-muted-foreground text-sm">
                    {t("queue", { count: book.queueLength })}
                  </p>
                ) : null}
              </div>
              <div data-slot="reserve-action">
                <ReserveBookAction book={book} viewerRole={viewerRole} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
                <Fact label={t("isbn")}>
                  <IdText value={book.isbn} />
                </Fact>
                <Fact label={t("publisher")}>{book.publisher ?? t("unknown")}</Fact>
                <Fact label={t("publicationYear")}>
                  {book.publicationYear ? <IdText value={book.publicationYear} /> : t("unknown")}
                </Fact>
                <Fact label={t("language")}>{languageLabel(book.language)}</Fact>
                <Fact label={t("category")}>{book.category.name}</Fact>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>
    </article>
  );
}
