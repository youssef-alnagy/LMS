"use client";

import { useTranslations } from "next-intl";
import { DateTimeText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import { ReservationStatusBadge } from "@/components/shared/status-badge";
import type { DataTableColumn } from "@/components/table/data-table";
import { Link } from "@/i18n/navigation";
import type { ReservationDto } from "../reservations.types";

export type ReservationColumnKey =
  "book" | "member" | "reservedAt" | "status" | "queue" | "expiresAt";

const linkClass = "text-primary font-medium underline-offset-4 hover:underline";

export function useReservationColumns(
  keys: readonly ReservationColumnKey[],
): DataTableColumn<ReservationDto>[] {
  const t = useTranslations("reservations");
  const all: Record<ReservationColumnKey, DataTableColumn<ReservationDto>> = {
    book: {
      key: "book",
      header: t("columns.book"),
      cell: (reservation) => (
        <div className="min-w-0 space-y-0.5">
          <Link href={`/books/${reservation.book.id}`} className={linkClass}>
            {reservation.book.title}
          </Link>
          <div className="text-muted-foreground text-xs">
            <IdText value={reservation.book.isbn} />
          </div>
        </div>
      ),
    },
    member: {
      key: "member",
      header: t("columns.member"),
      cell: (reservation) => (
        <Link href={`/staff/members/${reservation.member.id}`} className={linkClass}>
          {reservation.member.fullName}
        </Link>
      ),
    },
    reservedAt: {
      key: "reservedAt",
      header: t("columns.reservedAt"),
      cell: (reservation) => <DateTimeText value={reservation.reservedAt} />,
    },
    status: {
      key: "status",
      header: t("columns.status"),
      cell: (reservation) => <ReservationStatusBadge status={reservation.status} />,
    },
    queue: {
      key: "queue",
      header: t("columns.queue"),
      align: "end",
      cell: (reservation) =>
        reservation.queuePosition === null ? (
          "—"
        ) : (
          <span className="tabular-nums">
            {t("queuePosition", { position: reservation.queuePosition })}
          </span>
        ),
    },
    expiresAt: {
      key: "expiresAt",
      header: t("columns.expiresAt"),
      cell: (reservation) => <DateTimeText value={reservation.expiresAt} />,
    },
  };
  return keys.map((key) => all[key]);
}
