import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole } from "@/enums";
import { loansService } from "@/features/loans/server/loans.service";
import { Notification } from "@/features/notifications/server/notification.entity";
import type { User } from "@/features/users/server/user.entity";
import { getDataSource, repo } from "@/lib/database/database";
import { bookCounts, createBook, createLibrarian, createMember, expectInvariant, seedPolicy } from "../../../../test/circulation";
import { resetDatabase } from "../../../../test/db";
import { Reservation } from "./reservation.entity";
import { expireReservationHolds } from "./reservation.jobs";
import { reservationsService } from "./reservations.service";

const sendEmail = vi.hoisted(() => vi.fn(async () => true));
vi.mock("@/lib/email/mailer", () => ({ sendEmail }));

let librarian: User;
let alice: User;
let bob: User;
let carol: User;

beforeEach(async () => {
  vi.useRealTimers();
  await resetDatabase();
  sendEmail.mockReset();
  sendEmail.mockResolvedValue(true);
  await seedPolicy({ reservationHoldDays: 3 });
  librarian = await createLibrarian({ email: "lib@test.local" });
  alice = await createMember({ email: "alice@test.local", fullName: "Alice" });
  bob = await createMember({ email: "bob@test.local", fullName: "Bob" });
  carol = await createMember({ email: "carol@test.local", fullName: "Carol" });
});
afterEach(() => vi.useRealTimers());

function setNow(isoInstant: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(isoInstant));
}

const reserve = (u: User, bookId: number) => reservationsService.create({ id: u.id, role: UserRole.MEMBER }, { bookId });
const queue = async (bookId: number) =>
  (await (await repo(Reservation)).find({ where: { bookId }, order: { id: "ASC" } })).map((r) => `${r.memberId}:${r.status}`);
const readyNotes = async (userId: number) =>
  (await repo(Notification)).find({ where: { type: "RESERVATION_READY", userId } });

/** One copy on loan to a holder; members reserve in order, then the holder returns (first one gets the hold). */
async function heldBook(reservers: User[]) {
  setNow("2026-03-01T09:00:00Z");
  const book = await createBook({ title: "Dune" });
  const holder = await createMember({ email: "holder@test.local" });
  const loan = await loansService.issue(librarian.id, { memberId: holder.id, bookId: book.id });
  for (const member of reservers) {
    await reserve(member, book.id);
    vi.setSystemTime(new Date(Date.now() + 60_000)); // distinct reservedAt, FIFO
  }
  await loansService.returnLoan(loan.id, librarian.id);
  return book;
}

describe("expireReservationHolds", () => {
  it("does nothing before the hold expires", async () => {
    const book = await heldBook([alice]);
    setNow("2026-03-04T08:00:00Z"); // hold runs to 03-04 09:01
    expect(await expireReservationHolds()).toBe(0);
    expect(await queue(book.id)).toEqual([`${alice.id}:READY`]);
    await expectInvariant(book.id);
  });

  it("promotes the next ACTIVE queued member (READY, expiry, notification) and keeps the invariant", async () => {
    const book = await heldBook([alice, bob, carol]);
    expect(await queue(book.id)).toEqual([`${alice.id}:READY`, `${bob.id}:PENDING`, `${carol.id}:PENDING`]);

    setNow("2026-03-05T09:00:00Z");
    expect(await expireReservationHolds()).toBe(1);
    expect(await queue(book.id)).toEqual([`${alice.id}:EXPIRED`, `${bob.id}:READY`, `${carol.id}:PENDING`]);
    expect(await expectInvariant(book.id)).toMatchObject({ available: 0, held: 1, open: 0 });

    const bobRow = await (await repo(Reservation)).findOneByOrFail({ memberId: bob.id });
    expect(bobRow.expiresAt?.toISOString()).toBe("2026-03-08T09:00:00.000Z");
    const [note] = await readyNotes(bob.id);
    expect(note?.message).toContain("Dune");
    expect(note?.emailSentAt).not.toBeNull();
  });

  it("releases the copy when nobody else waits", async () => {
    const book = await heldBook([alice]);
    setNow("2026-03-05T09:00:00Z");
    expect(await expireReservationHolds()).toBe(1);
    expect(await queue(book.id)).toEqual([`${alice.id}:EXPIRED`]);
    expect(await expectInvariant(book.id)).toMatchObject({ available: 1, held: 0 });
  });

  it("skips queued members who are no longer ACTIVE and falls through to the next or to available", async () => {
    const book = await heldBook([alice, bob, carol]);
    await (await getDataSource()).query(`UPDATE users SET status = 'SUSPENDED' WHERE id = $1`, [bob.id]);
    setNow("2026-03-05T09:00:00Z");
    await expireReservationHolds();
    expect(await queue(book.id)).toEqual([`${alice.id}:EXPIRED`, `${bob.id}:PENDING`, `${carol.id}:READY`]);
    expect(await readyNotes(bob.id)).toHaveLength(0);
    await expectInvariant(book.id);

    await (await getDataSource()).query(`UPDATE users SET status = 'DEACTIVATED' WHERE id = $1`, [carol.id]);
    setNow("2026-03-09T09:00:00Z");
    expect(await expireReservationHolds()).toBe(1);
    expect(await queue(book.id)).toEqual([`${alice.id}:EXPIRED`, `${bob.id}:PENDING`, `${carol.id}:EXPIRED`]);
    expect(await expectInvariant(book.id)).toMatchObject({ available: 1, held: 0 });
  });

  it("is idempotent: a second run expires nothing and sends no extra notification", async () => {
    const book = await heldBook([alice, bob]);
    setNow("2026-03-05T09:00:00Z");
    expect(await expireReservationHolds()).toBe(1);
    expect(await expireReservationHolds()).toBe(0);
    expect(await readyNotes(bob.id)).toHaveLength(1);
    expect(await queue(book.id)).toEqual([`${alice.id}:EXPIRED`, `${bob.id}:READY`]);
    await expectInvariant(book.id);
  });

  it("a missed run catches up on several expired holds across books, and a cancelled hold is left alone", async () => {
    const first = await heldBook([alice]);
    const second = await createBook({ title: "Emma" });
    const holder = await createMember({ email: "holder2@test.local" });
    const loan = await loansService.issue(librarian.id, { memberId: holder.id, bookId: second.id });
    const r = await reserve(bob, second.id);
    await loansService.returnLoan(loan.id, librarian.id);
    const third = await createBook({ title: "Third" });
    const holder3 = await createMember({ email: "holder3@test.local" });
    const loan3 = await loansService.issue(librarian.id, { memberId: holder3.id, bookId: third.id });
    await reserve(carol, third.id);
    await loansService.returnLoan(loan3.id, librarian.id);
    await reservationsService.cancel(r.id, { id: bob.id, role: UserRole.MEMBER });

    setNow("2026-03-20T09:00:00Z"); // weeks later; no run in between
    expect(await expireReservationHolds()).toBe(2);
    for (const book of [first, second, third]) {
      expect(await expectInvariant(book.id)).toMatchObject({ available: 1, held: 0 });
    }
    expect(await bookCounts(second.id)).toMatchObject({ available: 1 });
  });

  it("an expired hold frees the copy so the next member can be issued the book", async () => {
    const book = await heldBook([alice]);
    setNow("2026-03-05T09:00:00Z");
    await expireReservationHolds();
    await expect(loansService.issue(librarian.id, { memberId: bob.id, bookId: book.id })).resolves.toMatchObject({ status: "ACTIVE" });
    await expectInvariant(book.id);
  });
});
