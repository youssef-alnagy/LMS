import "server-only";
import type { EntityManager } from "typeorm";

/**
 * Seams for features that do not exist yet. Each later phase replaces the body of one function
 * here, so members/users services and routes never change (D-32, API_DESIGN §5).
 */

export interface MemberCounts {
  /** ACTIVE + OVERDUE loans (BR-02). */
  activeLoans: number;
  /** Money string of UNPAID fines, e.g. "12.00" (BR-07). */
  unpaidFinesTotal: string;
}

export interface MemberReservationCounts {
  pendingReservations: number;
  readyReservations: number;
}

const NO_COUNTS: MemberCounts = { activeLoans: 0, unpaidFinesTotal: "0.00" };

/**
 * Phase 7/8: one grouped query each against `loans` (status IN ACTIVE, OVERDUE) and `fines`
 * (status UNPAID, SUM(amount)) for all `memberIds`, returning a map keyed by member id.
 * Batched so the member list never issues one query per row.
 */
export async function loadMemberCounts(memberIds: number[]): Promise<Map<number, MemberCounts>> {
  return new Map(memberIds.map((id) => [id, { ...NO_COUNTS }]));
}

/** Phase 7: PENDING / READY reservation counts for one member. */
export async function loadReservationCounts(memberId: number): Promise<MemberReservationCounts> {
  void memberId;
  return { pendingReservations: 0, readyReservations: 0 };
}

/** Phase 7: the member's READY holds, as ReservationDto[] (UC-10 step 2). */
export async function loadReadyReservations(memberId: number): Promise<unknown[]> {
  void memberId;
  return [];
}

/**
 * Phase 7: cancel the member's PENDING/READY reservations and pass any held copy on to the next
 * queued ACTIVE member or release it (D-32). Runs inside the caller's transaction, after the
 * status update, with the user row already locked.
 */
export async function cancelOpenReservations(memberId: number, manager: EntityManager): Promise<void> {
  void memberId;
  void manager;
  // No reservations exist before Phase 7.
}
