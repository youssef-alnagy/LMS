"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { ReservationStatusBadge } from "@/components/shared/status-badge";
import { FeatureTable } from "@/components/table/feature-table";
import { Button } from "@/components/ui/button";
import { ReservationStatus } from "@/enums";
import { useDisplayFormatters } from "@/features/loans/hooks/use-display-formatters";
import { reservationsApi } from "../client/reservations.api";
import { useCancelReservation } from "../hooks/use-cancel-reservation";
import type { ReservationDto } from "../reservations.types";
import { useReservationColumns } from "./reservation-columns";

/** A member's own reservations (FR-28/31): queue position, pickup deadline and Cancel. */
export function MyReservationsView() {
  const t = useTranslations("reservations");
  const tTable = useTranslations("table");
  const tStatus = useTranslations("status.reservation");
  const { cancelReservation, pending } = useCancelReservation();
  const display = useDisplayFormatters();
  const base = useReservationColumns(["book", "reservedAt"]);

  return (
    <FeatureTable<ReservationDto>
      endpoint={reservationsApi.mine}
      rowKey={(reservation) => reservation.id}
      searchPlaceholder={tTable("searchByBook")}
      emptyTitle={t("my.emptyTitle")}
      emptyDescription={t("my.emptyDescription")}
      filters={[
        {
          key: "status",
          label: t("my.filterStatus"),
          options: Object.values(ReservationStatus).map((status) => ({
            value: status,
            label: tStatus(status),
          })),
        },
      ]}
      columns={[
        ...base,
        {
          key: "status",
          header: t("columns.status"),
          cell: (reservation) => (
            <div className="space-y-1">
              <ReservationStatusBadge status={reservation.status} />
              {reservation.status === ReservationStatus.PENDING &&
              reservation.queuePosition !== null ? (
                <p className="text-muted-foreground text-xs tabular-nums">
                  {t("queuePosition", { position: reservation.queuePosition })}
                </p>
              ) : null}
              {reservation.status === ReservationStatus.READY && reservation.expiresAt ? (
                <p className="text-success-foreground text-xs font-medium">
                  {t("readyPickup", { date: display.dateTime(reservation.expiresAt) })}
                </p>
              ) : null}
            </div>
          ),
        },
        {
          key: "actions",
          header: <span className="sr-only">{t("cancel")}</span>,
          align: "end",
          cell: (reservation) =>
            reservation.status === ReservationStatus.PENDING ||
            reservation.status === ReservationStatus.READY ? (
              <Button
                size="sm"
                variant="outline"
                disabled={pending}
                leftIcon={<X aria-hidden="true" className="size-4" />}
                onClick={() => void cancelReservation(reservation)}
              >
                {t("cancel")}
              </Button>
            ) : null,
        },
      ]}
    />
  );
}
