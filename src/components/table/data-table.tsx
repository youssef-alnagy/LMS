"use client";

import { ArrowDown, ArrowUp, ChevronsUpDown, MoreHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { confirm } from "@/components/ui/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

export interface DataTableColumn<TRow> {
  key: string;
  header: ReactNode;
  cell?: (row: TRow, index: number) => ReactNode;
  sortable?: boolean;
  align?: "start" | "center" | "end";
  className?: string;
  headerClassName?: string;
}

export interface RowAction {
  label: string;
  icon?: ReactNode;
  onClick: () => void | Promise<void>;
  destructive?: boolean;
  confirm?: { title?: string; description?: string; confirmLabel?: string };
  hidden?: boolean;
  disabled?: boolean;
}

type SortOrder = "ASC" | "DESC";

export interface DataTableProps<TRow> {
  data: TRow[];
  columns: DataTableColumn<TRow>[];
  rowKey: (row: TRow) => string | number;
  rowActions?: (row: TRow) => RowAction[];
  sortBy?: string;
  sortOrder?: SortOrder;
  onSortChange?: (sortBy: string, sortOrder: SortOrder) => void;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: TRow) => void;
  /** Visually hidden table caption for screen readers. */
  caption?: string;
  className?: string;
}

const ALIGN: Record<NonNullable<DataTableColumn<unknown>["align"]>, string> = {
  start: "text-start",
  center: "text-center",
  end: "text-end",
};

const SKELETON_ROWS = 5;

function defaultCell<TRow>(row: TRow, key: string): ReactNode {
  const value = (row as Record<string, unknown>)[key];
  return value === undefined || value === null ? "" : String(value);
}

function RowActionsMenu({ actions }: { actions: RowAction[] }) {
  const t = useTranslations("table");
  const [pending, setPending] = useState(false);
  const visible = actions.filter((action) => !action.hidden);
  if (visible.length === 0) return null;

  async function run(action: RowAction) {
    if (action.confirm || action.destructive) {
      const ok = await confirm({
        title: action.confirm?.title,
        description: action.confirm?.description,
        confirmLabel: action.confirm?.confirmLabel,
        destructive: action.destructive,
      });
      if (!ok) return;
    }
    setPending(true);
    try {
      await action.onClick();
    } finally {
      setPending(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("rowActions")} disabled={pending} aria-busy={pending || undefined}>
          {pending ? <Spinner size="sm" /> : <MoreHorizontal aria-hidden="true" className="size-4" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {visible.map((action) => (
          <DropdownMenuItem
            key={action.label}
            destructive={action.destructive}
            disabled={action.disabled}
            onSelect={() => {
              void run(action);
            }}
          >
            {action.icon}
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SortHeader({
  header,
  active,
  order,
  onSort,
}: {
  header: ReactNode;
  active: boolean;
  order: SortOrder | undefined;
  onSort: () => void;
}) {
  const t = useTranslations("table");
  const next = active && order === "ASC" ? "sortDescending" : "sortAscending";
  const Icon = !active ? ChevronsUpDown : order === "ASC" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={onSort}
      className="-mx-2 inline-flex items-center gap-1 rounded-sm px-2 py-1 font-semibold uppercase tracking-wide transition-colors hover:bg-surface-sunken hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {header}
      <Icon aria-hidden="true" className={cn("size-3.5", !active && "text-subtle-foreground")} />
      <span className="sr-only">({t(next)})</span>
    </button>
  );
}

export function DataTable<TRow>({
  data,
  columns,
  rowKey,
  rowActions,
  sortBy,
  sortOrder,
  onSortChange,
  loading = false,
  error,
  onRetry,
  emptyTitle,
  emptyDescription,
  onRowClick,
  caption,
  className,
}: DataTableProps<TRow>) {
  const t = useTranslations("table");
  const hasError = error !== undefined && error !== null && error !== false;
  const columnCount = columns.length + (rowActions ? 1 : 0);

  function handleSort(column: DataTableColumn<TRow>) {
    if (!onSortChange) return;
    const nextOrder: SortOrder = sortBy === column.key && sortOrder === "ASC" ? "DESC" : "ASC";
    onSortChange(column.key, nextOrder);
  }

  function ariaSort(column: DataTableColumn<TRow>): "ascending" | "descending" | "none" | undefined {
    if (!column.sortable) return undefined;
    if (sortBy !== column.key) return "none";
    return sortOrder === "DESC" ? "descending" : "ascending";
  }

  function stateRow(content: ReactNode) {
    return (
      <tr>
        <td colSpan={columnCount}>{content}</td>
      </tr>
    );
  }

  function rowKeyDown(event: KeyboardEvent<HTMLTableRowElement>, row: TRow) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onRowClick?.(row);
    }
  }

  let body: ReactNode;
  if (loading && data.length === 0) {
    body = Array.from({ length: SKELETON_ROWS }, (_, rowIndex) => (
      <tr key={rowIndex} className="border-t border-border">
        {Array.from({ length: columnCount }, (_, colIndex) => (
          <td key={colIndex} className="px-4 py-3.5">
            <Skeleton className="h-4 w-full max-w-40" />
          </td>
        ))}
      </tr>
    ));
  } else if (hasError && data.length === 0) {
    body = stateRow(<ErrorState title={t("loadError")} onRetry={onRetry} />);
  } else if (data.length === 0) {
    body = stateRow(
      <EmptyState title={emptyTitle ?? t("empty")} description={emptyDescription ?? t("emptyDescription")} />,
    );
  } else {
    body = data.map((row, index) => (
      <tr
        key={rowKey(row)}
        onClick={onRowClick ? () => onRowClick(row) : undefined}
        onKeyDown={onRowClick ? (event) => rowKeyDown(event, row) : undefined}
        tabIndex={onRowClick ? 0 : undefined}
        className={cn(
          "border-t border-border transition-colors hover:bg-surface-muted",
          onRowClick && "cursor-pointer focus-visible:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        )}
      >
        {columns.map((column) => (
          <td
            key={column.key}
            className={cn(
              "px-4 py-3 align-middle text-foreground",
              ALIGN[column.align ?? "start"],
              // End-aligned cells hold numbers and short values ("3 / 5", amounts): keep them on one line.
              column.align === "end" && "whitespace-nowrap",
              column.className,
            )}
          >
            {column.cell ? column.cell(row, index) : defaultCell(row, column.key)}
          </td>
        ))}
        {rowActions ? (
          <td className="w-px px-2 py-2 text-end" onClick={(event) => event.stopPropagation()}>
            <RowActionsMenu actions={rowActions(row)} />
          </td>
        ) : null}
      </tr>
    ));
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border border-border bg-surface shadow-card transition-opacity",
        loading && data.length > 0 && "opacity-70",
        className,
      )}
      aria-busy={loading || undefined}
    >
      {/* `relative` keeps absolutely positioned sr-only text inside the scroll area (no page overflow). */}
      <div className="relative overflow-x-auto">
        {/* Wide tables keep a minimum width so columns are not squeezed on phones; the wrapper scrolls. */}
        <table className={cn("w-full border-collapse text-sm", columnCount >= 5 && "min-w-[44rem]")}>
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead className="bg-surface-muted text-xs text-muted-foreground">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={ariaSort(column)}
                  className={cn(
                    "px-4 py-3 font-semibold",
                    ALIGN[column.align ?? "start"],
                    !column.sortable && "uppercase tracking-wide",
                    column.headerClassName,
                  )}
                >
                  {column.sortable && onSortChange ? (
                    <SortHeader
                      header={column.header}
                      active={sortBy === column.key}
                      order={sortOrder}
                      onSort={() => handleSort(column)}
                    />
                  ) : (
                    column.header
                  )}
                </th>
              ))}
              {rowActions ? (
                <th scope="col" className="w-px px-2 py-3">
                  <span className="sr-only">{t("rowActions")}</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>{body}</tbody>
        </table>
      </div>
    </div>
  );
}
