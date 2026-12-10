import "server-only";
import type { EntityManager } from "typeorm";
import { reservationsService } from "@/features/reservations/server/reservations.service";
import type { ReservationDto } from "@/features/reservations/reservations.types";
import { getDataSource } from "@/lib/database/database";

/**
 * Phase 7 wiring of the member counts and reservation cancellation (D-32, API_DESIGN §5).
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
 * One grouped query each against `loans` (ACTIVE + OVERDUE) and `fines` (UNPAID, SUM(amount)) for
 * all `memberIds`, keyed by member id, so the member list never issues one query per row.
 */
export async function loadMemberCounts(memberIds: number[]): Promise<Map<number, MemberCounts>> {
  const counts = new Map(memberIds.map((id) => [id, { ...NO_COUNTS }]));
  if (memberIds.length === 0) return counts;
  const { manager } = await getDataSource();
  const loans: { member_id: number; count: string }[] = await manager.query(
    `SELECT member_id, count(*) AS count FROM loans
      WHERE member_id = ANY($1::int[]) AND status IN ('ACTIVE','OVERDUE') GROUP BY member_id`,
    [memberIds],
  );
  for (const row of loans) {
    const entry = counts.get(row.member_id);
    if (entry) entry.activeLoans = Number(row.count);
  }
  const fines: { member_id: number; total: string }[] = await manager.query(
    `SELECT member_id, SUM(amount)::numeric(10,2)::text AS total FROM fines
      WHERE member_id = ANY($1::int[]) AND status = 'UNPAID' GROUP BY member_id`,
    [memberIds],
  );
  for (const row of fines) {
    const entry = counts.get(row.member_id);
    if (entry) entry.unpaidFinesTotal = row.total;
  }
  return counts;
}

/** PENDING / READY reservation counts for one member. */
export async function loadReservationCounts(memberId: number): Promise<MemberReservationCounts> {
  return reservationsService.countsForMember(memberId);
}

/** The member's READY holds, as ReservationDto[] (UC-10 step 2). */
export async function loadReadyReservations(memberId: number): Promise<ReservationDto[]> {
  return reservationsService.readyForMember(memberId);
}

/**
 * Cancels the member's PENDING/READY reservations and passes any held copy on to the next queued
 * ACTIVE member or releases it (D-32). Runs inside the caller's transaction, after the status
 * update, with the user row already locked.
 */
export async function cancelOpenReservations(
  memberId: number,
  manager: EntityManager,
  afterCommit: (task: () => Promise<void> | void) => void,
): Promise<void> {
  await reservationsService.cancelOpenForMember(memberId, manager, afterCommit);
}
