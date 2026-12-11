"use client";

import { useState } from "react";
import { DataTable, type DataTableProps } from "./data-table";
import { Pagination } from "./pagination";

const PAGE_SIZE_OPTIONS = [10, 20, 50];

export type LocalTableProps<TRow> = Omit<DataTableProps<TRow>, "sortBy" | "sortOrder" | "onSortChange" | "onRowClick"> & {
  defaultPageSize?: number;
};

/**
 * A table over rows that are already in memory (report results, small lists): the same `DataTable`
 * look and the same `Pagination` footer as `FeatureTable`, with the paging done on the client.
 * The index passed to a column's `cell` is the position in the whole list, not on the page.
 */
export function LocalTable<TRow>({ data, columns, defaultPageSize = 10, loading, ...table }: LocalTableProps<TRow>) {
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [requestedPage, setRequestedPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(data.length / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const offset = (page - 1) * pageSize;
  const rows = data.slice(offset, offset + pageSize);

  return (
    <div className="space-y-4">
      <DataTable
        {...table}
        loading={loading}
        data={rows}
        columns={columns.map((column) => ({
          ...column,
          cell: column.cell ? (row: TRow, index: number) => column.cell?.(row, offset + index) : undefined,
        }))}
      />
      {data.length > 0 ? (
        <Pagination
          page={page}
          totalPages={totalPages}
          total={data.length}
          onPageChange={setRequestedPage}
          pageSize={pageSize}
          pageSizeOptions={
            PAGE_SIZE_OPTIONS.includes(pageSize)
              ? PAGE_SIZE_OPTIONS
              : [...PAGE_SIZE_OPTIONS, pageSize].sort((a, b) => a - b)
          }
          onPageSizeChange={(size) => {
            setPageSize(size);
            setRequestedPage(1);
          }}
        />
      ) : null}
    </div>
  );
}
