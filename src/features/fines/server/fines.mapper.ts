import "server-only";
import type { FineDto } from "../fines.types";
import type { Fine } from "./fine.entity";

/** Fine with its `loan.book` and `member` relations loaded. */
export type FineWithRefs = Omit<Fine, "member" | "loan" | "collectedBy" | "waivedBy"> & {
  member: { id: number; fullName: string };
  loan: { book: { id: number; title: string } };
};

export function toFineDto(fine: FineWithRefs): FineDto {
  return {
    id: fine.id,
    loanId: fine.loanId,
    member: { id: fine.member.id, fullName: fine.member.fullName },
    book: { id: fine.loan.book.id, title: fine.loan.book.title },
    amount: fine.amount,
    reason: fine.reason,
    status: fine.status,
    createdAt: fine.createdAt.toISOString(),
    paidAt: fine.paidAt?.toISOString() ?? null,
    waivedAt: fine.waivedAt?.toISOString() ?? null,
    waiverReason: fine.waiverReason,
  };
}
