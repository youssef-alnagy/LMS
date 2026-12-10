import type { FineStatus } from "@/enums";

export interface FineDto {
  id: number;
  loanId: number;
  member: { id: number; fullName: string };
  book: { id: number; title: string };
  /** Money string, e.g. "12.00". */
  amount: string;
  reason: string;
  status: FineStatus;
  createdAt: string;
  paidAt: string | null;
  waivedAt: string | null;
  waiverReason: string | null;
}
