"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { FeatureTable } from "@/components/table/feature-table";
import { ReservationStatus } from "@/enums";
import { reservationsApi } from "../client/reservations.api";
import type { ReservationDto } from "../reservations.types";
import { useReservationColumns } from "./reservation-columns";

/**
 * Staff reservations (FR-28/29): opens on the READY holds waiting at the desk (the status filter
 * defaults to READY; "All" shows every reservation). There is deliberately no cancel action:
 * FR-31 gives cancelling to the member only.
 */
export function StaffReservationsTable() {
  const t = useTranslations("reservations");
  const tStatus = useTranslations("status.reservation");
  const searchParams = useSearchParams();
  const columns = useReservationColumns(["book", "member", "reservedAt", "status", "queue", "expiresAt"]);
  const status = searchParams.has("status") ? searchParams.get("status") : ReservationStatus.READY;
  const isReady = status === ReservationStatus.READY;

  return (
    <FeatureTable<ReservationDto>
      endpoint={reservationsApi.list}
      rowKey={(reservation) => reservation.id}
      searchPlaceholder={t("searchPlaceholder")}
      columns={columns}
      emptyTitle={isReady ? t("staff.emptyReadyTitle") : t("emptyTitle")}
      emptyDescription={isReady ? t("staff.emptyReadyDescription") : t("emptyDescription")}
      filters={[
        {
          key: "status",
          label: t("my.filterStatus"),
          defaultValue: ReservationStatus.READY,
          options: Object.values(ReservationStatus).map((value) => ({ value, label: tStatus(value) })),
        },
      ]}
    />
  );
}
