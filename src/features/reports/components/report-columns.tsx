"use client";

import { useTranslations } from "next-intl";
import { DateText, DateTimeText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import { MoneyText } from "@/components/shared/money-text";
import { LoanStatusBadge, UserStatusBadge } from "@/components/shared/status-badge";
import type { DataTableColumn } from "@/components/table/data-table";
import type { FineDto } from "@/features/fines/fines.types";
import type { LoanDto } from "@/features/loans/loans.types";
import type { UserProfile } from "@/features/users/users.types";
import { LoanStatus } from "@/enums";
import type { MostBorrowedRow } from "../reports.types";

/** Plain (non-link) columns so the same sets work on screen and on the printed page. */

export function useMostBorrowedColumns(): DataTableColumn<MostBorrowedRow>[] {
  const t = useTranslations("reports.columns");
  return [
    { key: "rank", header: t("rank"), className: "w-12 tabular-nums", cell: (_row, index) => index + 1 },
    { key: "title", header: t("book"), cell: (row) => <span className="font-medium">{row.title}</span> },
    { key: "isbn", header: t("isbn"), cell: (row) => <IdText value={row.isbn} /> },
    {
      key: "loanCount",
      header: t("loanCount"),
      align: "end",
      cell: (row) => <span className="font-medium tabular-nums">{row.loanCount}</span>,
    },
  ];
}

export function useLoanReportColumns(): DataTableColumn<LoanDto>[] {
  const t = useTranslations("reports.columns");
  return [
    { key: "id", header: t("loanNumber"), cell: (loan) => <IdText value={loan.id} /> },
    {
      key: "book",
      header: t("book"),
      cell: (loan) => (
        <div className="min-w-0 space-y-0.5">
          <p className="font-medium">{loan.book.title}</p>
          <p className="text-muted-foreground text-xs">
            <IdText value={loan.book.isbn} />
          </p>
        </div>
      ),
    },
    { key: "member", header: t("member"), cell: (loan) => loan.member.fullName },
    { key: "issueDate", header: t("issueDate"), cell: (loan) => <DateText value={loan.issueDate} className="whitespace-nowrap" /> },
    { key: "dueDate", header: t("dueDate"), cell: (loan) => <DateText value={loan.dueDate} className="whitespace-nowrap" /> },
    {
      key: "status",
      header: t("status"),
      cell: (loan) => <LoanStatusBadge status={loan.isOverdue ? LoanStatus.OVERDUE : loan.status} />,
    },
  ];
}

export function useFineReportColumns(): DataTableColumn<FineDto>[] {
  const t = useTranslations("reports.columns");
  return [
    { key: "id", header: t("fineNumber"), cell: (fine) => <IdText value={fine.id} /> },
    { key: "member", header: t("member"), cell: (fine) => fine.member.fullName },
    { key: "book", header: t("book"), cell: (fine) => fine.book.title },
    {
      key: "amount",
      header: t("amount"),
      align: "end",
      cell: (fine) => <MoneyText amount={fine.amount} className="font-medium" />,
    },
    { key: "reason", header: t("reason"), cell: (fine) => fine.reason },
    { key: "paidAt", header: t("paidAt"), cell: (fine) => <DateTimeText value={fine.paidAt} className="whitespace-nowrap" /> },
  ];
}

export function useMemberReportColumns(): DataTableColumn<UserProfile>[] {
  const t = useTranslations("reports.columns");
  return [
    { key: "fullName", header: t("name"), cell: (user) => <span className="font-medium">{user.fullName}</span> },
    { key: "email", header: t("email"), cell: (user) => <span dir="ltr">{user.email}</span> },
    { key: "phone", header: t("phone"), cell: (user) => (user.phone ? <IdText value={user.phone} /> : null) },
    { key: "status", header: t("status"), cell: (user) => <UserStatusBadge status={user.status} /> },
    { key: "createdAt", header: t("registeredAt"), cell: (user) => <DateTimeText value={user.createdAt} className="whitespace-nowrap" /> },
  ];
}
