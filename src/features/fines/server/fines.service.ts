import "server-only";
import type { EntityManager } from "typeorm";
import { FineStatus } from "@/enums";
import { notify } from "@/features/notifications/server/notifications.service";
import { User } from "@/features/users/server/user.entity";
import { serverTranslator } from "@/lib/http/translator";
import { toFineDto } from "./fines.mapper";
import { Fine } from "./fine.entity";
import type { FineDto } from "../fines.types";

type AfterCommit = (task: () => Promise<void> | void) => void;

/** Fine creation lives here; pay/waive/lists arrive in Phase 8. */
class FinesService {
  /**
   * FR-32: creates the (single) fine of a returned loan with the reason in the member's language
   * and notifies them. Caller guarantees `amount` is chargeable and holds the loan/book locks.
   */
  async createForReturn(
    manager: EntityManager,
    afterCommit: AfterCommit,
    input: { loanId: number; memberId: number; bookId: number; bookTitle: string; amount: string; daysLate: number },
  ): Promise<FineDto> {
    const member = await manager.getRepository(User).findOneByOrFail({ id: input.memberId });
    const reason = serverTranslator(member.preferredLanguage)("notifications.fineReason", { days: input.daysLate });
    const repository = manager.getRepository(Fine);
    const fine = await repository.save(
      repository.create({
        loanId: input.loanId,
        memberId: input.memberId,
        amount: input.amount,
        reason,
        status: FineStatus.UNPAID,
      }),
    );
    await notify(manager, afterCommit, {
      userId: input.memberId,
      type: "FINE_CREATED",
      params: { title: input.bookTitle, amount: input.amount, days: input.daysLate },
      link: "/my/fines",
    });
    return toFineDto({
      ...fine,
      member: { id: member.id, fullName: member.fullName },
      loan: { book: { id: input.bookId, title: input.bookTitle } },
    });
  }
}

export const finesService = new FinesService();
