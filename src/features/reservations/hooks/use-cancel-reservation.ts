"use client";

import { useTranslations } from "next-intl";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import { useApiMutation } from "@/lib/api-client";
import { reservationsApi } from "../client/reservations.api";
import type { ReservationDto } from "../reservations.types";

/** Member-only cancel (FR-31) with a destructive confirmation; refusals come back translated. */
export function useCancelReservation() {
  const t = useTranslations("reservations");
  const tc = useTranslations("common");
  const confirm = useConfirm();
  const mutation = useApiMutation(reservationsApi.cancel, {
    invalidate: [reservationsApi.mine, reservationsApi.list],
  });

  async function cancelReservation(reservation: ReservationDto): Promise<boolean> {
    const ok = await confirm({
      title: t("cancelTitle"),
      description: t("cancelDescription", { title: reservation.book.title }),
      confirmLabel: t("cancelConfirm"),
      destructive: true,
    });
    if (!ok) return false;
    try {
      await mutation.mutateAsync({ params: { id: reservation.id } });
      toast.success(t("cancelled"));
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tc("somethingWentWrong"));
      return false;
    }
  }

  return { cancelReservation, pending: mutation.isPending };
}
