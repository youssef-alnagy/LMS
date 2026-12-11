"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  pageSize?: number;
  pageSizeOptions?: number[];
  onPageSizeChange?: (pageSize: number) => void;
  total?: number;
  className?: string;
}

type PageItem = number | "ellipsis-start" | "ellipsis-end";

/** Page numbers with first/last always shown and `siblingCount` pages around the current one. */
export function getPageItems(page: number, totalPages: number, siblingCount = 1): PageItem[] {
  const maxVisible = siblingCount * 2 + 5; // first, last, current, siblings, 2 ellipses
  if (totalPages <= maxVisible) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const left = Math.max(page - siblingCount, 1);
  const right = Math.min(page + siblingCount, totalPages);
  const showStartEllipsis = left > 2;
  const showEndEllipsis = right < totalPages - 1;
  const edgeCount = siblingCount * 2 + 3;

  if (!showStartEllipsis && showEndEllipsis) {
    return [...range(1, edgeCount), "ellipsis-end", totalPages];
  }
  if (showStartEllipsis && !showEndEllipsis) {
    return [1, "ellipsis-start", ...range(totalPages - edgeCount + 1, totalPages)];
  }
  return [1, "ellipsis-start", ...range(left, right), "ellipsis-end", totalPages];
}

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

const pageButton =
  "inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-md border px-2 text-sm font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40";
const idleButton = "border-border bg-surface text-foreground hover:bg-surface-muted";

/**
 * Pagination footer: record summary and page size on the start side, page navigation on the end
 * side (mirrors automatically in RTL). Previous/Next stay visible and are disabled at the edges.
 */
export function Pagination({
  page,
  totalPages,
  onPageChange,
  pageSize,
  pageSizeOptions = [10, 20, 50],
  onPageSizeChange,
  total,
  className,
}: PaginationProps) {
  const t = useTranslations("pagination");
  const tTable = useTranslations("table");
  const pages = Math.max(totalPages, 1);
  const current = Math.min(Math.max(page, 1), pages);

  let summary: string | null = null;
  if (total !== undefined) {
    const size = pageSize ?? 0;
    const from = total === 0 ? 0 : size > 0 ? (current - 1) * size + 1 : 1;
    const to = size > 0 ? Math.min(current * size, total) : total;
    summary = tTable("summary", { from, to, total });
  }

  const showPageSize = pageSize !== undefined && onPageSizeChange !== undefined;
  const pageSizeLabelId = useId();

  return (
    <div
      className={cn(
        "flex flex-col gap-3 border-t border-border pt-4 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {summary ? <p className="tabular-nums text-foreground">{summary}</p> : null}
        {showPageSize ? (
          <div className="flex items-center gap-2">
            <span id={pageSizeLabelId}>{t("pageSize")}</span>
            <Select
              size="sm"
              aria-labelledby={pageSizeLabelId}
              className="w-20"
              value={String(pageSize)}
              onValueChange={(value) => onPageSizeChange(Number(value))}
              options={pageSizeOptions.map((option) => ({ value: String(option), label: String(option) }))}
            />
          </div>
        ) : null}
      </div>

      <nav aria-label={t("label")} className="flex flex-wrap items-center gap-1.5">
        <span className="me-2 tabular-nums" aria-live="polite">
          {t("pageOf", { page: current, totalPages: pages })}
        </span>
        <button
          type="button"
          aria-label={t("previous")}
          disabled={current <= 1}
          onClick={() => onPageChange(current - 1)}
          className={cn(pageButton, idleButton, "pe-3")}
        >
          <ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
          <span className="hidden sm:inline">{t("previousShort")}</span>
        </button>
        {getPageItems(current, pages).map((item) =>
          typeof item === "string" ? (
            <span key={item} aria-hidden="true" className="inline-flex size-9 items-center justify-center">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              aria-label={t("goToPage", { page: item })}
              aria-current={item === current ? "page" : undefined}
              onClick={() => (item === current ? undefined : onPageChange(item))}
              className={cn(
                pageButton,
                item === current ? "border-primary bg-primary text-primary-foreground shadow-sm" : idleButton,
              )}
            >
              {item}
            </button>
          ),
        )}
        <button
          type="button"
          aria-label={t("next")}
          disabled={current >= pages}
          onClick={() => onPageChange(current + 1)}
          className={cn(pageButton, idleButton, "ps-3")}
        >
          <span className="hidden sm:inline">{t("nextShort")}</span>
          <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
        </button>
      </nav>
    </div>
  );
}
