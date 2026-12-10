"use client";

import { useTranslations } from "next-intl";
import { DateText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import type { DataTableColumn } from "@/components/table/data-table";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { LoanDto } from "../loans.types";
import { LoanStatusCell } from "./loan-status-cell";

export type LoanColumnKey =
  "loanNumber" | "book" | "member" | "issueDate" | "dueDate" | "returnDate" | "status" | "renewals";

const linkClass = "text-primary font-medium underline-offset-4 hover:underline";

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
          <Link href={`/books/${loan.book.id}`} className={linkClass}>
            {loan.book.title}
          </Link>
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
        <Link href={`/staff/members/${loan.member.id}`} className={linkClass}>
          {loan.member.fullName}
        </Link>
      ),
    },
    issueDate: {
      key: "issueDate",
      header: t("issueDate"),
      sortable: sortable.includes("issueDate"),
      cell: (loan) => <DateText value={loan.issueDate} />,
    },
    dueDate: {
      key: "dueDate",
      header: t("dueDate"),
      sortable: sortable.includes("dueDate"),
      cell: (loan) => (
        <DateText
          value={loan.dueDate}
          className={cn(loan.isOverdue && !loan.returnDate && "text-danger font-semibold")}
        />
      ),
    },
    returnDate: {
      key: "returnDate",
      header: t("returnDate"),
      cell: (loan) => <DateText value={loan.returnDate} />,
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
