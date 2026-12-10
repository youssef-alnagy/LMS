import type { LoanStatus } from "@/enums";
import type { FineDto } from "@/features/fines/fines.types";
import type { ReservationDto } from "@/features/reservations/reservations.types";

export interface LoanDto {
  id: number;
  book: { id: number; title: string; isbn: string };
  member: { id: number; fullName: string };
  issuedBy: { id: number; fullName: string };
  issueDate: string;
  dueDate: string;
  returnDate: string | null;
  renewalCount: number;
  status: LoanStatus;
  isOverdue: boolean;
}

/** POST /api/loans/:id/return */
export interface ReturnResult {
  loan: LoanDto;
  fine: FineDto | null;
  heldForReservation: ReservationDto | null;
}

/** `details` of 409 NO_COPY_AVAILABLE (UC-10 4a). */
export interface NoCopyAvailableDetails {
  canReserve: boolean;
}

/** `details` of 409 MEMBER_HAS_UNPAID_FINES. */
export interface UnpaidFinesDetails {
  unpaidTotal: string;
}
