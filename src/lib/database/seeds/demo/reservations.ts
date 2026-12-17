/**
 * Demo reservations from data/07-reservations.json. `planReservations` checks them against the loans
 * and the hold period; `insertReservations` writes them (a FULFILLED one points at its loan).
 */
import { ReservationStatus } from "@/enums";
import type { Book } from "@/features/books/server/book.entity";
import { Reservation } from "@/features/reservations/server/reservation.entity";
import type { User } from "@/features/users/server/user.entity";
import { addDays, daysBetween } from "@/lib/dates";
import { RESERVATIONS } from "./data";
import { at, type CirculationContext, daysAgo, holdExpiry } from "./helpers";
import type { PlannedLoan } from "./loans";
import type { DemoReservation } from "./types";

export interface PlannedReservation {
  seed: DemoReservation;
  book: Book;
  member: User;
  reservedDate: string;
  heldDate: string | null;
}

const isOpen = (status: ReservationStatus) =>
  status === ReservationStatus.PENDING || status === ReservationStatus.READY;

export async function planReservations(
  ctx: CirculationContext,
  loans: PlannedLoan[],
): Promise<PlannedReservation[]> {
  const reservations: PlannedReservation[] = [];
  for (const seed of RESERVATIONS) {
    const r: PlannedReservation = {
      seed,
      book: await ctx.book(seed.isbn),
      member: await ctx.user(seed.member),
      reservedDate: daysAgo(ctx, seed.reservedDaysAgo),
      heldDate: seed.heldDaysAgo === undefined ? null : daysAgo(ctx, seed.heldDaysAgo),
    };
    // The daily job expires a READY hold reservationHoldDays after it was offered.
    if (r.heldDate) {
      const expired =
        daysBetween(addDays(r.heldDate, ctx.policy.reservationHoldDays), ctx.today) >= 0;
      if (expired !== (seed.status === ReservationStatus.EXPIRED))
        throw new Error(`Reservation ${seed.key}: READY holds are within, EXPIRED past, the hold`);
    }
    if (isOpen(seed.status)) {
      const onLoan = loans.find(
        (l) => !l.returnDate && l.book.id === r.book.id && l.member.id === r.member.id,
      );
      if (onLoan) throw new Error(`Reservation ${seed.key}: the member has this book on loan`);
      // checkRenew refuses a renewal while another member waits for the book.
      const renewed = loans.find(
        (l) =>
          !l.returnDate &&
          l.seed.renewals &&
          l.book.id === r.book.id &&
          l.member.id !== r.member.id &&
          daysBetween(r.reservedDate, l.originalDueDate) >= 0,
      );
      if (renewed)
        throw new Error(`Loan ${renewed.seed.key}: renewed while ${seed.key} waited for the book`);
    }
    reservations.push(r);
  }
  return reservations;
}

/** Writes the reservations; returns each reservation key's id. */
export async function insertReservations(
  ctx: CirculationContext,
  reservations: PlannedReservation[],
  loanIds: Map<string, number>,
): Promise<Map<string, number>> {
  const repo = ctx.manager.getRepository(Reservation);
  const ids = new Map<string, number>();
  for (const r of reservations) {
    const row = await repo.save(
      repo.create({
        bookId: r.book.id,
        memberId: r.member.id,
        reservedAt: at(r.reservedDate, 9),
        expiresAt: r.heldDate ? holdExpiry(ctx, at(r.heldDate, 12)) : null,
        status: r.seed.status,
        loanId: r.seed.loanKey ? (loanIds.get(r.seed.loanKey) as number) : null,
      }),
    );
    ids.set(r.seed.key, row.id);
  }
  return ids;
}
