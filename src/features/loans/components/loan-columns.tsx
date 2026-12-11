"use client";

import { useTranslations } from "next-intl";
import { DateText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import type { DataTableColumn } from "@/components/table/data-table";
import { TableLink } from "@/components/table/table-link";
import { cn } from "@/lib/utils";
import type { LoanDto } from "../loans.types";
import { LoanStatusCell } from "./loan-status-cell";

export type LoanColumnKey =
  "loanNumber" | "book" | "member" | "issueDate" | "dueDate" | "returnDate" | "status" | "renewals";

/** Column set shared by the staff loans list, a member's loan tabs and the member's own loans. */
export function useLoanColumns(
  keys: readonly LoanColumnKey[],
  sortable: readonly LoanColumnKey[] = [],
): DataTableColumn<LoanDto>[] {
  const t = useTranslations("loans.columns");
  const all: Record<LoanColumnKey, DataTableColumn<LoanDto>> = {
    loanNumber: {
      key: "id",
      header: t("loanNumber"),
      sortable: sortable.includes("loanNumber"),
      cell: (loan) => <IdText value={loan.id} />,
    },
    book: {
      key: "book",
      header: t("book"),
      cell: (loan) => (
        <div className="min-w-0 space-y-0.5">
          <TableLink href={`/books/${loan.book.id}`}>
            {loan.book.title}
          </TableLink>
          <div className="text-muted-foreground text-xs">
            <IdText value={loan.book.isbn} />
          </div>
        </div>
      ),
    },
    member: {
      key: "member",
      header: t("member"),
      cell: (loan) => (
        <TableLink href={`/staff/members/${loan.member.id}`}>
          {loan.member.fullName}
        </TableLink>
      ),
    },
    issueDate: {
      key: "issueDate",
      header: t("issueDate"),
      sortable: sortable.includes("issueDate"),
      cell: (loan) => <DateText value={loan.issueDate} className="whitespace-nowrap" />,
    },
    dueDate: {
      key: "dueDate",
      header: t("dueDate"),
      sortable: sortable.includes("dueDate"),
      cell: (loan) => (
        <DateText
          value={loan.dueDate}
          className={cn("whitespace-nowrap", loan.isOverdue && !loan.returnDate && "text-danger font-semibold")}
        />
      ),
    },
    returnDate: {
      key: "returnDate",
      header: t("returnDate"),
      cell: (loan) => <DateText value={loan.returnDate} className="whitespace-nowrap" />,
    },
    status: { key: "status", header: t("status"), cell: (loan) => <LoanStatusCell loan={loan} /> },
    renewals: {
      key: "renewals",
      header: t("renewals"),
      align: "end",
      cell: (loan) => <span className="tabular-nums">{loan.renewalCount}</span>,
    },
  };
  return keys.map((key) => all[key]);
}
