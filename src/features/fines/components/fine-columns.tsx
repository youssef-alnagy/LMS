"use client";

import { useTranslations } from "next-intl";
import { DateTimeText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import { MoneyText } from "@/components/shared/money-text";
import { FineStatusBadge } from "@/components/shared/status-badge";
import type { DataTableColumn } from "@/components/table/data-table";
import { Link } from "@/i18n/navigation";
import type { FineDto } from "../fines.types";

export type FineColumnKey =
  "fineNumber" | "member" | "book" | "amount" | "reason" | "status" | "createdAt" | "paidAt";

const linkClass = "text-primary font-medium underline-offset-4 hover:underline";

/** Column set shared by the staff fines desk, the member profile tab and the member's own fines. */
export function useFineColumns(
  keys: readonly FineColumnKey[],
  sortable: readonly FineColumnKey[] = [],
): DataTableColumn<FineDto>[] {
  const t = useTranslations("fines.columns");
  const all: Record<FineColumnKey, DataTableColumn<FineDto>> = {
    fineNumber: {
      key: "id",
      header: t("fineNumber"),
      cell: (fine) => <IdText value={fine.id} />,
    },
    member: {
      key: "member",
      header: t("member"),
      cell: (fine) => (
        <Link href={`/staff/members/${fine.member.id}`} className={linkClass}>
          {fine.member.fullName}
        </Link>
      ),
    },
    book: {
      key: "book",
      header: t("book"),
      cell: (fine) => (
        <Link href={`/books/${fine.book.id}`} className={linkClass}>
          {fine.book.title}
        </Link>
      ),
    },
    amount: {
      key: "amount",
      header: t("amount"),
      align: "end",
      sortable: sortable.includes("amount"),
      cell: (fine) => <MoneyText amount={fine.amount} className="font-medium" />,
    },
    reason: {
      key: "reason",
      header: t("reason"),
      cell: (fine) => (
        <div className="min-w-0 space-y-0.5">
          <p>{fine.reason}</p>
          {fine.waiverReason ? (
            <p className="text-muted-foreground text-xs">
              {t("waivedReason", { reason: fine.waiverReason })}
            </p>
          ) : null}
        </div>
      ),
    },
    status: {
      key: "status",
      header: t("status"),
      cell: (fine) => <FineStatusBadge status={fine.status} />,
    },
    createdAt: {
      key: "createdAt",
      header: t("createdAt"),
      sortable: sortable.includes("createdAt"),
      cell: (fine) => <DateTimeText value={fine.createdAt} />,
    },
    paidAt: {
      key: "paidAt",
      header: t("paidAt"),
      sortable: sortable.includes("paidAt"),
      cell: (fine) => <DateTimeText value={fine.paidAt} />,
    },
  };
  return keys.map((key) => all[key]);
}
