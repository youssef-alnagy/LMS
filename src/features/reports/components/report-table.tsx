"use client";

import type { DataTableProps } from "@/components/table/data-table";
import { LocalTable } from "@/components/table/local-table";
import { cn } from "@/lib/utils";

export type ReportTableProps<TRow> = Pick<
  DataTableProps<TRow>,
  "data" | "columns" | "rowKey" | "loading" | "error" | "onRetry" | "caption" | "emptyTitle" | "emptyDescription"
> & {
  /** `print`: a plain full-width table that wraps to the page and repeats its header on every sheet. */
  variant?: "screen" | "print";
  heading?: string;
};

const ALIGN = { start: "text-start", center: "text-center", end: "text-end" } as const;

export function ReportTable<TRow>({ variant = "screen", heading, ...table }: ReportTableProps<TRow>) {
  const body =
    variant === "screen" ? (
      <LocalTable {...table} />
    ) : (
      <table className="w-full border-collapse text-xs">
        {table.caption ? <caption className="sr-only">{table.caption}</caption> : null}
        <thead className="table-header-group">
          <tr>
            {table.columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn("border-b border-foreground px-2 py-1.5 font-semibold", ALIGN[column.align ?? "start"])}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.data.map((row, index) => (
            <tr key={table.rowKey(row)} className="break-inside-avoid border-b border-border">
              {table.columns.map((column) => (
                <td key={column.key} className={cn("px-2 py-1.5 align-top", ALIGN[column.align ?? "start"])}>
                  {column.cell ? column.cell(row, index) : null}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  if (variant === "print" && table.data.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        {table.emptyTitle}
      </p>
    );
  }
  if (!heading) return body;
  return (
    <section className="space-y-2">
      <h2 className="text-base font-semibold text-foreground">{heading}</h2>
      {body}
    </section>
  );
}
