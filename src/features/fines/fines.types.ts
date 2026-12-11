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

/** GET /api/me/fines — page plus the member's total unpaid amount (all pages). */
export interface MyFinesResponse {
  data: FineDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  unpaidTotal: string;
}
