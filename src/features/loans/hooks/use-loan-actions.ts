"use client";

import { useTranslations } from "next-intl";
import { useConfirm, type ConfirmOptions } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import { finesApi } from "@/features/fines/client/fines.api";
import { membersApi } from "@/features/members/client/members.api";
import { reservationsApi } from "@/features/reservations/client/reservations.api";
import { useApiMutation } from "@/lib/api-client";
import { loansApi } from "../client/loans.api";
import type { LoanDto, ReturnResult } from "../loans.types";
import { useDisplayFormatters } from "./use-display-formatters";

const INVALIDATE = [
  loansApi.list,
  loansApi.myLoans,
  loansApi.memberLoans,
  reservationsApi.list,
  reservationsApi.memberReservations,
  finesApi.list,
  finesApi.memberFines,
  membersApi.get,
] as const;

/**
 * Renew / return actions shared by the staff loans table, the member's own loans and the return desk.
 * `*ConfirmOptions` feed `RowAction.confirm`; `confirmAndRenew` is for plain buttons.
 * Server refusals (LOAN_OVERDUE, RENEWAL_LIMIT_REACHED, …) arrive translated and are shown as toasts.
 */
export function useLoanActions() {
  const t = useTranslations("loans");
  const tc = useTranslations("common");
  const confirm = useConfirm();
  const display = useDisplayFormatters();
  const renewMutation = useApiMutation(loansApi.renew, { invalidate: INVALIDATE });
  const returnMutation = useApiMutation(loansApi.return, { invalidate: INVALIDATE });

  const failure = (error: unknown) =>
    toast.error(error instanceof Error ? error.message : tc("somethingWentWrong"));

  async function renew(loan: LoanDto): Promise<LoanDto | null> {
    try {
      const renewed = await renewMutation.mutateAsync({ params: { id: loan.id } });
      toast.success(t("renewed", { date: display.date(renewed.dueDate) }));
      return renewed;
    } catch (error) {
      failure(error);
      return null;
    }
  }

  async function returnLoan(
    loan: LoanDto,
    options: { silent?: boolean } = {},
  ): Promise<ReturnResult | null> {
    try {
      const result = await returnMutation.mutateAsync({ params: { id: loan.id } });
      if (!options.silent) {
        toast.success(
          result.fine
            ? t("returnedWithFine", {
                title: loan.book.title,
                amount: display.money(result.fine.amount),
              })
            : t("returned", { title: loan.book.title }),
        );
      }
      return result;
    } catch (error) {
      failure(error);
      return null;
    }
  }

  const renewConfirmOptions = (loan: LoanDto) => ({
    title: t("renewTitle"),
    description: t("renewDescription", {
      title: loan.book.title,
      dueDate: display.date(loan.dueDate),
    }),
    confirmLabel: t("renewConfirm"),
  });

  const returnConfirmOptions = (loan: LoanDto) => ({
    title: t("returnTitle"),
    description: t("returnDescription", { title: loan.book.title, member: loan.member.fullName }),
    confirmLabel: t("returnConfirm"),
  });

  const confirmAndRenew = async (loan: LoanDto) => {
    const options: ConfirmOptions = renewConfirmOptions(loan);
    if (!(await confirm(options))) return null;
    return renew(loan);
  };

  return {
    renew,
    returnLoan,
    renewConfirmOptions,
    returnConfirmOptions,
    confirmAndRenew,
    pending: renewMutation.isPending || returnMutation.isPending,
  };
}
