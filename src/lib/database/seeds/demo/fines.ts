/**
 * Demo fines from data/06-fines.json, one per late return (planLoans checks which loans those are).
 * The amount and reason come from the fine rules, as returnLoan would write them; a fine is paid or
 * waived the day after the return.
 */
import { FineStatus } from "@/enums";
import { Fine } from "@/features/fines/server/fine.entity";
import type { User } from "@/features/users/server/user.entity";
import { addDays } from "@/lib/dates";
import { serverTranslator } from "@/lib/http/translator";
import { at, type CirculationContext } from "./helpers";
import type { PlannedLoan } from "./loans";

/** Writes the fines; returns each fined loan key's fine id. */
export async function insertFines(
  ctx: CirculationContext,
  loans: PlannedLoan[],
  loanIds: Map<string, number>,
  admin: User,
): Promise<Map<string, number>> {
  const repo = ctx.manager.getRepository(Fine);
  const ids = new Map<string, number>();
  for (const loan of loans) {
    const { fine, fineAmount, returnDate } = loan;
    if (!fine || !fineAmount || !returnDate) continue;
    const settledAt = at(addDays(returnDate, 1), 11);
    const collector = fine.collectedBy ? await ctx.user(fine.collectedBy) : null;
    const waived = fine.status === FineStatus.WAIVED;
    const row = await repo.save(
      repo.create({
        loanId: loanIds.get(loan.seed.key) as number,
        memberId: loan.member.id,
        amount: fineAmount,
        reason: serverTranslator(loan.member.preferredLanguage)("notifications.fineReason", {
          days: loan.daysLate,
        }),
        status: fine.status,
        paidAt: fine.status === FineStatus.PAID ? settledAt : null,
        collectedById: collector?.id ?? null,
        waivedAt: waived ? settledAt : null,
        waivedById: waived ? admin.id : null,
        waiverReason: waived ? (fine.reason ?? null) : null,
        createdAt: at(returnDate, 12),
      }),
    );
    ids.set(loan.seed.key, row.id);
  }
  return ids;
}
