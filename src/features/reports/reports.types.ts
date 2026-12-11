import type { FineDto } from "@/features/fines/fines.types";
import type { LoanDto } from "@/features/loans/loans.types";
import type { UserProfile } from "@/features/users/users.types";

interface ReportRange {
  from: string;
  to: string;
}

export interface MostBorrowedRow {
  bookId: number;
  title: string;
  isbn: string;
  loanCount: number;
}
export interface MostBorrowedReport extends ReportRange {
  rows: MostBorrowedRow[];
}

/** S-08: loans currently ACTIVE/OVERDUE whose issue date is in range. */
export interface LoansReport extends ReportRange {
  active: LoanDto[];
  overdue: LoanDto[];
  totals: { active: number; overdue: number };
}

/** Fines with `paid_at` in range; `total` is a money string. */
export interface FinesCollectedReport extends ReportRange {
  rows: FineDto[];
  total: string;
}

export interface NewMembersReport extends ReportRange {
  rows: UserProfile[];
  count: number;
}

/** A generated report tagged with its type (print page, Excel export, view components). */
export type ReportResult =
  | { type: "most-borrowed"; report: MostBorrowedReport }
  | { type: "loans"; report: LoansReport }
  | { type: "fines-collected"; report: FinesCollectedReport }
  | { type: "new-members"; report: NewMembersReport };
