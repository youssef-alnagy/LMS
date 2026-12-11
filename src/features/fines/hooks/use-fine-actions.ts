"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "@/components/ui/toast";
import { useDisplayFormatters } from "@/features/loans/hooks/use-display-formatters";
import { membersApi } from "@/features/members/client/members.api";
import { useApiMutation } from "@/lib/api-client";
import { finesApi } from "../client/fines.api";
import type { FineDto } from "../fines.types";

const INVALIDATE = [finesApi.list, finesApi.mine, membersApi.get, membersApi.list] as const;

const MEMBER_FINES_URL = /^\/members\/\d+\/fines$/;

/**
 * Staff actions on a fine. `payConfirmOptions` feeds `RowAction.confirm` (the desk confirms the cash
 * amount first, FR-33). Server refusals (FINE_NOT_UNPAID, …) arrive translated and are shown as toasts.
 */
export function useFineActions() {
  const t = useTranslations("fines");
  const tc = useTranslations("common");
  const display = useDisplayFormatters();
  const queryClient = useQueryClient();
  // The member-profile tab binds the member id into its URL, so match those queries by pattern.
  const refreshMemberFines = () =>
    queryClient.invalidateQueries({
      predicate: ({ queryKey }) => typeof queryKey[1] === "string" && MEMBER_FINES_URL.test(queryKey[1]),
    });
  const payMutation = useApiMutation(finesApi.pay, { invalidate: INVALIDATE, onSuccess: refreshMemberFines });
  const waiveMutation = useApiMutation(finesApi.waive, { invalidate: INVALIDATE, onSuccess: refreshMemberFines });

  const failure = (error: unknown) =>
    toast.error(error instanceof Error ? error.message : tc("somethingWentWrong"));

  async function pay(fine: FineDto): Promise<FineDto | null> {
    try {
      const paid = await payMutation.mutateAsync({ params: { id: fine.id } });
      toast.success(t("pay.done", { amount: display.money(paid.amount) }));
      return paid;
    } catch (error) {
      failure(error);
      return null;
    }
  }

  const payConfirmOptions = (fine: FineDto) => ({
    title: t("pay.title"),
    description: t("pay.description", {
      member: fine.member.fullName,
      amount: display.money(fine.amount),
      book: fine.book.title,
    }),
    confirmLabel: t("pay.confirm"),
  });

  /** Throws on failure so the waive form can show the server message. */
  async function waive(fine: FineDto, reason: string): Promise<FineDto> {
    const waived = await waiveMutation.mutateAsync({ params: { id: fine.id }, body: { reason } });
    toast.success(t("waive.done"));
    return waived;
  }

  return { pay, waive, payConfirmOptions, pending: payMutation.isPending || waiveMutation.isPending };
}
