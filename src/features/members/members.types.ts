import type { ReservationDto } from "@/features/reservations/reservations.types";
import type { UserProfile } from "@/features/users/users.types";

/** Row of GET /api/members. */
export interface MemberListItem extends UserProfile {
  activeLoans: number;
  /** Money string, e.g. "12.00". */
  unpaidFinesTotal: string;
}

/** GET /api/members/:id — profile plus summary counts. */
export interface MemberDetails extends MemberListItem {
  pendingReservations: number;
  readyReservations: number;
}

/** GET /api/members/lookup?q= (UC-10 step 2). */
export interface MemberLookupResult {
  member: UserProfile;
  activeLoans: number;
  maxActiveLoans: number;
  unpaidFinesTotal: string;
  readyReservations: ReservationDto[];
}
