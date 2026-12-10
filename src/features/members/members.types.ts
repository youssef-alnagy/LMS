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

/**
 * GET /api/members/lookup?q= (UC-10 step 2). `readyReservations` is typed loosely until
 * the reservations feature exists (Phase 7 replaces it with ReservationDto[]).
 */
export interface MemberLookupResult {
  member: UserProfile;
  activeLoans: number;
  maxActiveLoans: number;
  unpaidFinesTotal: string;
  readyReservations: unknown[];
}
