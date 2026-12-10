"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { FeatureTable } from "@/components/table/feature-table";
import type { Endpoint } from "@/lib/api-client";
import type { PaginatedResponse } from "@/types/api";
import { reservationsApi } from "../client/reservations.api";
import type { MyReservationsQuery } from "../reservations.schemas";
import type { ReservationDto } from "../reservations.types";
import { useReservationColumns } from "./reservation-columns";

function memberReservationsEndpoint(memberId: number) {
  return {
    ...reservationsApi.memberReservations,
    url: `/members/${memberId}/reservations`,
  } as Endpoint<{
    query: MyReservationsQuery;
    response: PaginatedResponse<ReservationDto>;
  }>;
}

/** Read-only reservation list inside the staff member profile. */
export function MemberReservationsTable({ memberId }: { memberId: number }) {
  const t = useTranslations("reservations.member");
  const endpoint = useMemo(() => memberReservationsEndpoint(memberId), [memberId]);
  const columns = useReservationColumns(["book", "reservedAt", "status", "queue", "expiresAt"]);
  return (
    <FeatureTable<ReservationDto>
      endpoint={endpoint}
      rowKey={(reservation) => reservation.id}
      searchable={false}
      syncWithUrl={false}
      defaultPageSize={10}
      columns={columns}
      emptyTitle={t("emptyTitle")}
      emptyDescription={t("emptyDescription")}
    />
  );
}
