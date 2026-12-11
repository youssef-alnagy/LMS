"use client";

import { Archive, ArchiveRestore, ChevronRight, CircleCheck, Clock, Pencil } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { IdText } from "@/components/shared/id-text";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import { UserRole } from "@/enums";
import { ReserveBookAction } from "@/features/reservations/components/reserve-book-action";
import { Link, useRouter } from "@/i18n/navigation";
import { useApiMutation } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { booksApi } from "../client/books.api";
import type { BookDetails } from "../books.types";
import { useBookLanguageLabel } from "../hooks/use-book-language-options";
import { BookCover } from "./book-cover";
import { RelatedBooks } from "./related-books";

/** Descriptions longer than this are collapsed behind "Read more". */
const COLLAPSE_AFTER = 480;

function Breadcrumb({ book }: { book: BookDetails }) {
  const t = useTranslations("books.details");
  return (
    <nav aria-label={t("breadcrumb")}>
      <ol className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-sm">
        <li>
          <Link href="/" className="hover:text-foreground hover:underline">
            {t("catalogue")}
          </Link>
        </li>
        <ChevronRight aria-hidden="true" className="size-3.5 rtl:rotate-180" />
        <li>
          <Link
            href={`/?categoryId=${book.category.id}`}
            dir="auto"
            className="hover:text-foreground hover:underline"
          >
            {book.category.name}
          </Link>
        </li>
        <ChevronRight aria-hidden="true" className="size-3.5 rtl:rotate-180" />
        <li aria-current="page" className="text-foreground max-w-[18rem] truncate font-medium">
          <span dir="auto">{book.title}</span>
        </li>
      </ol>
    </nav>
  );
}

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-border grid grid-cols-[7.5rem_1fr] gap-3 border-b py-2.5 text-sm sm:grid-cols-[9rem_1fr]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-foreground min-w-0 break-words">
        <span dir="auto">{children}</span>
      </dd>
    </div>
  );
}

function Description({ text }: { text: string }) {
  const t = useTranslations("books.details");
  const [expanded, setExpanded] = useState(false);
  const collapsible = text.length > COLLAPSE_AFTER;
  return (
    <div className="space-y-3">
      <p
        id="book-description"
        dir="auto"
        className={cn(
          "text-foreground max-w-prose text-base leading-8 whitespace-pre-line",
          collapsible && !expanded && "line-clamp-6",
        )}
      >
        {text}
      </p>
      {collapsible ? (
        <Button
          variant="link"
          className="px-0"
          aria-expanded={expanded}
          aria-controls="book-description"
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? t("showLess") : t("readMore")}
        </Button>
      ) : null}
    </div>
  );
}

/** Edit / Archive / Restore for staff only (the API enforces the same rule). */
function StaffActions({ book }: { book: BookDetails }) {
  const t = useTranslations("books");
  const tc = useTranslations("common");
  const confirm = useConfirm();
  const router = useRouter();
  const archive = useApiMutation(booksApi.archive, { invalidate: [booksApi.list, booksApi.get] });
  const unarchive = useApiMutation(booksApi.unarchive, { invalidate: [booksApi.list, booksApi.get] });

  async function toggleArchive() {
    const archiving = !book.archived;
    const ok = await confirm({
      title: archiving ? t("archiveTitle") : t("unarchiveTitle"),
      description: archiving
        ? t("archiveDescription", { title: book.title })
        : t("unarchiveDescription", { title: book.title }),
      confirmLabel: archiving ? t("archiveConfirm") : t("unarchiveConfirm"),
      destructive: archiving,
    });
    if (!ok) return;
    try {
      await (archiving ? archive : unarchive).mutateAsync({ params: { id: book.id } });
      toast.success(archiving ? t("archived") : t("unarchived"));
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tc("somethingWentWrong"));
    }
  }

  return (
    <div className="flex flex-wrap gap-2" data-slot="staff-actions">
      <Button asChild>
        <Link href={`/staff/books/${book.id}/edit`}>
          <Pencil aria-hidden="true" className="size-4" />
          {t("editBook")}
        </Link>
      </Button>
      <Button
        variant="outline"
        className={cn(!book.archived && "border-danger/40 text-danger-foreground hover:bg-danger-soft")}
        loading={archive.isPending || unarchive.isPending}
        onClick={() => void toggleArchive()}
      >
        {book.archived ? (
          <ArchiveRestore aria-hidden="true" className="size-4" />
        ) : (
          <Archive aria-hidden="true" className="size-4" />
        )}
        {book.archived ? t("unarchive") : t("archive")}
      </Button>
    </div>
  );
}

/**
 * Public book details (FR-15): cover, title, authors, availability with the role-appropriate action
 * (Reserve for members FR-27, sign-in for visitors, management for staff), the full description,
 * the metadata that exists, and related books. `viewerRole` is null for visitors.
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
  const isStaff = viewerRole === UserRole.ADMIN || viewerRole === UserRole.LIBRARIAN;
  const state = book.archived ? "archived" : book.isAvailable ? "available" : "unavailable";
  const StatusIcon = state === "available" ? CircleCheck : Clock;
  const fullDescription =
    book.description && book.description.length > (book.excerpt?.length ?? 0) ? book.description : null;

  return (
    <article>
      <div className="border-border from-primary-soft/60 to-background border-b bg-gradient-to-b">
        <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <Breadcrumb book={book} />
          <div className="grid items-start gap-8 md:grid-cols-[minmax(0,17rem)_1fr] md:gap-10 lg:grid-cols-[minmax(0,20rem)_1fr] lg:gap-14">
            <div className="mx-auto w-48 max-w-full sm:w-56 md:mx-0 md:w-full">
              <BookCover
                book={book}
                priority
                sizes="(min-width: 1024px) 320px, (min-width: 768px) 272px, 224px"
                className="shadow-[0_18px_36px_-12px_oklch(0.24_0.02_250/0.45),0_4px_8px_oklch(0.24_0.02_250/0.2)]"
              />
            </div>

            <div className="min-w-0 space-y-6">
              <header className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary" dir="auto">
                    {book.category.name}
                  </Badge>
                  <Badge variant="neutral">{languageLabel(book.language)}</Badge>
                  {book.archived ? <Badge variant="warning">{t("archivedBadge")}</Badge> : null}
                </div>
                <h1 className="text-foreground text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl ltr:font-serif">
                  <span dir="auto">{book.title}</span>
                </h1>
                <p className="text-muted-foreground flex flex-wrap items-baseline gap-x-1.5 text-lg">
                  <span>{t("by")}</span>
                  {book.authors.map((author, index) => (
                    <span key={author.id}>
                      <Link
                        href={isStaff ? `/staff/authors/${author.id}` : `/?search=${encodeURIComponent(author.name)}`}
                        dir="auto"
                        className="text-foreground hover:text-primary font-medium underline-offset-4 hover:underline"
                      >
                        {author.name}
                      </Link>
                      {index < book.authors.length - 1 ? <span aria-hidden="true">,</span> : null}
                    </span>
                  ))}
                </p>
              </header>

              {book.excerpt ? (
                <p dir="auto" className="text-muted-foreground max-w-prose text-base leading-7 text-pretty">
                  {fullDescription ? (
                    <>
                      {book.excerpt}{" "}
                      <a href="#about" className="text-link hover:text-link-hover whitespace-nowrap underline-offset-4 hover:underline">
                        {t("readFull")}
                      </a>
                    </>
                  ) : (
                    book.excerpt
                  )}
                </p>
              ) : null}

              <section
                aria-label={t("availability")}
                className={cn(
                  "max-w-xl space-y-4 rounded-xl border p-5",
                  state === "available" && "border-success/30 bg-success-soft/60",
                  state === "unavailable" && "border-warning/40 bg-warning-soft/70",
                  state === "archived" && "border-border bg-surface-muted",
                )}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full",
                      state === "available" && "bg-success text-primary-foreground",
                      state === "unavailable" && "bg-warning text-accent-foreground",
                      state === "archived" && "bg-surface-sunken text-muted-foreground",
                    )}
                  >
                    {state === "archived" ? (
                      <Archive aria-hidden="true" className="size-5" />
                    ) : (
                      <StatusIcon aria-hidden="true" className="size-5" />
                    )}
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-foreground text-lg font-semibold">{t(`status.${state}`)}</p>
                    <p className="text-muted-foreground text-sm">
                      {t("copiesValue", { available: book.availableCopies, total: book.totalCopies })}
                    </p>
                    {book.queueLength > 0 ? (
                      <p className="text-muted-foreground text-sm">{t("queue", { count: book.queueLength })}</p>
                    ) : null}
                  </div>
                </div>
                <div data-slot="reserve-action" className="empty:hidden">
                  <ReserveBookAction book={book} viewerRole={viewerRole} />
                </div>
                {isStaff ? <StaffActions book={book} /> : null}
              </section>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl space-y-12 px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_24rem] lg:gap-14">
          {fullDescription ? (
            <section id="about" aria-labelledby="about-title" className="space-y-4 scroll-mt-6">
              <h2 id="about-title" className="text-foreground text-xl font-semibold tracking-tight ltr:font-serif">
                {t("description")}
              </h2>
              <Description text={fullDescription} />
            </section>
          ) : null}

          <section
            aria-labelledby="info-title"
            className={cn(!fullDescription && "lg:col-span-2")}
          >
            <h2 id="info-title" className="text-foreground text-xl font-semibold tracking-tight ltr:font-serif">
              {t("information")}
            </h2>
            <dl className={cn("mt-3", !fullDescription && "md:grid md:grid-cols-2 md:gap-x-12")}>
              <Meta label={t("authors")}>
                {format.list(
                  book.authors.map((author) => author.name),
                  { type: "conjunction", style: "long" },
                )}
              </Meta>
              {book.publisher ? <Meta label={t("publisher")}>{book.publisher}</Meta> : null}
              {book.publicationYear ? (
                <Meta label={t("publicationYear")}>
                  <IdText value={book.publicationYear} />
                </Meta>
              ) : null}
              <Meta label={t("language")}>{languageLabel(book.language)}</Meta>
              <Meta label={t("category")}>{book.category.name}</Meta>
              <Meta label={t("isbn")}>
                <IdText value={book.isbn} />
              </Meta>
              <Meta label={t("copies")}>
                {t("copiesBreakdown", { total: book.totalCopies, available: book.availableCopies })}
              </Meta>
            </dl>
          </section>
        </div>

        <RelatedBooks bookId={book.id} authorCount={book.authors.length} categoryName={book.category.name} />
      </div>
    </article>
  );
}
