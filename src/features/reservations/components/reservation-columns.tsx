"use client";

import { useTranslations } from "next-intl";
import { DateTimeText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import { ReservationStatusBadge } from "@/components/shared/status-badge";
import type { DataTableColumn } from "@/components/table/data-table";
import { TableLink } from "@/components/table/table-link";
import type { ReservationDto } from "../reservations.types";

export type ReservationColumnKey =
  "book" | "member" | "reservedAt" | "status" | "queue" | "expiresAt";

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
          <TableLink href={`/books/${reservation.book.id}`}>
            {reservation.book.title}
          </TableLink>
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
        <TableLink href={`/staff/members/${reservation.member.id}`}>
          {reservation.member.fullName}
        </TableLink>
      ),
    },
    reservedAt: {
      key: "reservedAt",
      header: t("columns.reservedAt"),
      cell: (reservation) => <DateTimeText value={reservation.reservedAt} className="whitespace-nowrap" />,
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
      cell: (reservation) => <DateTimeText value={reservation.expiresAt} className="whitespace-nowrap" />,
    },
  };
  return keys.map((key) => all[key]);
}
