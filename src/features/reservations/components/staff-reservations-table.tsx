"use client";

import { useTranslations } from "next-intl";
import { FeatureTable } from "@/components/table/feature-table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ReservationStatus } from "@/enums";
import { reservationsApi } from "../client/reservations.api";
import type { ReservationDto } from "../reservations.types";
import { useReservationColumns } from "./reservation-columns";

const VIEWS = [
  { value: "ready", status: ReservationStatus.READY },
  { value: "waiting", status: ReservationStatus.PENDING },
  { value: "all", status: undefined },
] as const;

function ReservationsList({ status }: { status: string | undefined }) {
  const t = useTranslations("reservations");
  const columns = useReservationColumns([
    "book",
    "member",
    "reservedAt",
    "status",
    "queue",
    "expiresAt",
  ]);
  const isReady = status === ReservationStatus.READY;
  return (
    <FeatureTable<ReservationDto>
      endpoint={reservationsApi.list}
      rowKey={(reservation) => reservation.id}
      query={{ status }}
      searchable={false}
      syncWithUrl={false}
      columns={columns}
      emptyTitle={isReady ? t("staff.emptyReadyTitle") : t("emptyTitle")}
      emptyDescription={isReady ? t("staff.emptyReadyDescription") : t("emptyDescription")}
    />
  );
}

/**
 * Staff reservations (FR-28/29): opens on the READY holds waiting at the desk. There is deliberately
 * no cancel action: FR-31 gives cancelling to the member only.
 */
export function StaffReservationsTable() {
  const t = useTranslations("reservations.staff");
  return (
    <Tabs defaultValue="ready" className="space-y-4">
      <div className="max-w-full overflow-x-auto">
        <TabsList aria-label={t("tabsLabel")}>
          {VIEWS.map((view) => (
            <TabsTrigger key={view.value} value={view.value}>
              {t(view.value)}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {VIEWS.map((view) => (
        <TabsContent key={view.value} value={view.value}>
          <ReservationsList status={view.status} />
        </TabsContent>
      ))}
    </Tabs>
  );
}
