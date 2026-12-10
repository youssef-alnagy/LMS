"use client";

import { Archive, ArchiveRestore, ExternalLink, Pencil, Plus } from "lucide-react";
import { usePathname, useRouter as useNextRouter, useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { BookAvailabilityBadge } from "@/components/shared/status-badge";
import { IdText } from "@/components/shared/id-text";
import { FeatureTable } from "@/components/table/feature-table";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useCategoryOptions } from "@/features/categories/hooks/use-category-options";
import { Link, useRouter } from "@/i18n/navigation";
import { useApiMutation } from "@/lib/api-client";
import { booksApi } from "../client/books.api";
import type { BookListItem } from "../books.types";
import { useBookLanguageLabel, useBookLanguageOptions } from "../hooks/use-book-language-options";

const SHOW_ARCHIVED_PARAM = "includeArchived";

/** Staff book list (FR-07…09): search, filters, optional archived titles, row actions. */
export function StaffBooksTable() {
  const t = useTranslations("books");
  const tc = useTranslations("catalogue");
  const format = useFormatter();
  const router = useRouter();
  const nextRouter = useNextRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const categories = useCategoryOptions();
  const languages = useBookLanguageOptions();
  const languageLabel = useBookLanguageLabel();
  const archive = useApiMutation(booksApi.archive, { invalidate: [booksApi.list, booksApi.get] });
  const unarchive = useApiMutation(booksApi.unarchive, {
    invalidate: [booksApi.list, booksApi.get],
  });

  const showArchived = searchParams.get(SHOW_ARCHIVED_PARAM) === "true";

  function toggleArchived(checked: boolean) {
    const params = new URLSearchParams(searchParams.toString());
    if (checked) params.set(SHOW_ARCHIVED_PARAM, "true");
    else params.delete(SHOW_ARCHIVED_PARAM);
    params.delete("page");
    const qs = params.toString();
    nextRouter.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  async function run(action: () => Promise<unknown>, successMessage: string) {
    try {
      await action();
      toast.success(successMessage);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tc("loadError"));
    }
  }

  return (
    <FeatureTable<BookListItem>
      endpoint={booksApi.list}
      rowKey={(book) => book.id}
      query={{ includeArchived: showArchived || undefined }}
      defaultSortBy="title"
      searchPlaceholder={t("searchPlaceholder")}
      emptyTitle={t("emptyTitle")}
      emptyDescription={t("emptyDescription")}
      filters={[
        { key: "categoryId", label: tc("category"), options: categories.options },
        { key: "language", label: tc("language"), options: languages },
        {
          key: "availability",
          label: tc("availability"),
          options: [
            { value: "available", label: tc("availableOnly") },
            { value: "unavailable", label: tc("unavailableOnly") },
          ],
        },
      ]}
      columns={[
        {
          key: "title",
          header: t("columns.title"),
          sortable: true,
          cell: (book) => (
            <div className="min-w-0">
              <p className="font-medium">{book.title}</p>
              <p className="text-muted-foreground text-xs">{languageLabel(book.language)}</p>
            </div>
          ),
        },
        { key: "isbn", header: t("columns.isbn"), cell: (book) => <IdText value={book.isbn} /> },
        {
          key: "authors",
          header: t("columns.authors"),
          cell: (book) =>
            format.list(
              book.authors.map((author) => author.name),
              { type: "unit", style: "narrow" },
            ),
        },
        { key: "category", header: t("columns.category"), cell: (book) => book.category.name },
        {
          key: "copies",
          header: t("columns.copies"),
          align: "end",
          cell: (book) => (
            <span className="tabular-nums">
              {t("copiesValue", { available: book.availableCopies, total: book.totalCopies })}
            </span>
          ),
        },
        {
          key: "status",
          header: t("columns.status"),
          cell: (book) => (
            <BookAvailabilityBadge available={book.isAvailable} archived={book.archived} />
          ),
        },
      ]}
      rowActions={(book) => [
        {
          label: t("edit"),
          icon: <Pencil aria-hidden="true" className="size-4" />,
          onClick: () => router.push(`/staff/books/${book.id}/edit`),
        },
        {
          label: t("view"),
          icon: <ExternalLink aria-hidden="true" className="size-4" />,
          onClick: () => router.push(`/books/${book.id}`),
        },
        {
          label: t("archive"),
          icon: <Archive aria-hidden="true" className="size-4" />,
          hidden: book.archived,
          destructive: true,
          confirm: {
            title: t("archiveTitle"),
            description: t("archiveDescription", { title: book.title }),
            confirmLabel: t("archiveConfirm"),
          },
          onClick: () => run(() => archive.mutateAsync({ params: { id: book.id } }), t("archived")),
        },
        {
          label: t("unarchive"),
          icon: <ArchiveRestore aria-hidden="true" className="size-4" />,
          hidden: !book.archived,
          confirm: {
            title: t("unarchiveTitle"),
            description: t("unarchiveDescription", { title: book.title }),
            confirmLabel: t("unarchiveConfirm"),
          },
          onClick: () =>
            run(() => unarchive.mutateAsync({ params: { id: book.id } }), t("unarchived")),
        },
      ]}
      toolbar={
        <>
          <label className="text-foreground flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(event) => toggleArchived(event.target.checked)}
              className="accent-primary size-4"
            />
            {t("showArchived")}
          </label>
          <Button asChild>
            <Link href="/staff/books/new">
              <Plus aria-hidden="true" className="size-4" />
              {t("new")}
            </Link>
          </Button>
        </>
      }
    />
  );
}
