import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole, UserStatus } from "@/enums";
import { booksService } from "@/features/books/server/books.service";
import { updateBookSchema } from "@/features/books/books.schemas";
import { loansService } from "@/features/loans/server/loans.service";
import { Notification } from "@/features/notifications/server/notification.entity";
import { membersService } from "@/features/members/server/members.service";
import { loadMemberCounts, loadReadyReservations, loadReservationCounts } from "@/features/members/server/member-hooks";
import { staffService } from "@/features/users/server/staff.service";
import type { User } from "@/features/users/server/user.entity";
import { getDataSource, repo } from "@/lib/database/database";
import { AppError } from "@/lib/http/errors";
import { bookCounts, createBook, createLibrarian, createMember, expectInvariant, seedPolicy } from "../../../../test/circulation";
import { resetDatabase } from "../../../../test/db";
import { Reservation } from "./reservation.entity";
import { listReservationsQuery, myReservationsQuery } from "../reservations.schemas";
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
  await seedPolicy();
  librarian = await createLibrarian({ email: "lib@test.local" });
  alice = await createMember({ email: "alice@test.local", fullName: "Alice" });
  bob = await createMember({ email: "bob@test.local", fullName: "Bob" });
  carol = await createMember({ email: "carol@test.local", fullName: "Carol" });
});
afterEach(() => vi.useRealTimers());

const asMember = (u: User) => ({ id: u.id, role: UserRole.MEMBER });
const asStaff = { id: 0, role: UserRole.LIBRARIAN };
const issue = (memberId: number, bookId: number) => loansService.issue(librarian.id, { memberId, bookId });
const reserve = (u: User, bookId: number) => reservationsService.create(asMember(u), { bookId });
const setStatus = (id: number, status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED") => membersService.setStatus(id, { status });
const listRes = (q: Record<string, unknown>) => reservationsService.list(listReservationsQuery.parse(q));
const myRes = (id: number) => reservationsService.listForMember(id, myReservationsQuery.parse({}));
const queue = async (bookId: number) =>
  (await (await repo(Reservation)).find({ where: { bookId }, order: { id: "ASC" } })).map((r) => `${r.memberId}:${r.status}`);

async function expectConflict(promise: Promise<unknown>, code: string, details?: Record<string, unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(AppError);
  expect(error).toMatchObject({ statusCode: 409, code });
  if (details) expect((error as AppError).details).toMatchObject(details);
}

/** A book with `copies` copies, all on loan to throw-away members, so reservations are possible. */
async function takenBook(copies = 1) {
  const book = await createBook({ copies });
  const holders: { loanId: number; memberId: number }[] = [];
  for (let i = 0; i < copies; i++) {
    const holder = await createMember({ email: `holder${book.id}-${i}@test.local` });
    holders.push({ loanId: (await issue(holder.id, book.id)).id, memberId: holder.id });
  }
  return { book, holders };
}

describe("create", () => {
  it("creates a PENDING reservation with queue positions in FIFO order", async () => {
    const { book } = await takenBook();
    const a = await reserve(alice, book.id);
    const b = await reserve(bob, book.id);
    expect(a).toMatchObject({ status: "PENDING", queuePosition: 1, expiresAt: null, member: { id: alice.id }, book: { id: book.id } });
    expect(b.queuePosition).toBe(2);
    expect((await booksService.getById(book.id, { role: UserRole.MEMBER })).queueLength).toBe(2);
    await expectInvariant(book.id);
  });

  it("409 BOOK_AVAILABLE while a copy is free (FR-27)", async () => {
    const book = await createBook({ copies: 2 });
    await expectConflict(reserve(alice, book.id), "BOOK_AVAILABLE");
  });

  it("409 ALREADY_RESERVED (service check and DB partial unique index)", async () => {
    const { book } = await takenBook();
    await reserve(alice, book.id);
    await expectConflict(reserve(alice, book.id), "ALREADY_RESERVED");
    // The partial unique index is the backstop for the check.
    await expect(
      (await getDataSource()).query(
        `INSERT INTO reservations (book_id, member_id, status) VALUES ($1, $2, 'PENDING')`,
        [book.id, alice.id],
      ),
    ).rejects.toMatchObject({ code: "23505" });
  });

  it("allows a new reservation after the previous one was cancelled", async () => {
    const { book } = await takenBook();
    const first = await reserve(alice, book.id);
    await reservationsService.cancel(first.id, asMember(alice));
    expect((await reserve(alice, book.id)).status).toBe("PENDING");
  });

  it("409 ALREADY_ON_LOAN when the member has the book (BR-09)", async () => {
    const book = await createBook({ copies: 2 });
    await issue(alice.id, book.id);
    await issue(bob.id, book.id);
    await expectConflict(reserve(alice, book.id), "ALREADY_ON_LOAN");
  });

  it("409 MEMBER_HAS_UNPAID_FINES with details.unpaidTotal (BR-07)", async () => {
    const { book } = await takenBook();
    await (await getDataSource()).query(`INSERT INTO loans (book_id, member_id, issued_by_id, issue_date, due_date, return_date, status)
      VALUES ($1, $2, $3, '2026-01-01', '2026-01-15', '2026-01-20', 'RETURNED')`, [book.id, alice.id, librarian.id]);
    await (await getDataSource()).query(
      `INSERT INTO fines (loan_id, member_id, amount, reason) SELECT id, member_id, 10, 'x' FROM loans WHERE member_id = $1`,
      [alice.id],
    );
    await expectConflict(reserve(alice, book.id), "MEMBER_HAS_UNPAID_FINES", { unpaidTotal: "10.00" });
  });

  it("409 MEMBER_NOT_ACTIVE and 409 BOOK_ARCHIVED", async () => {
    const { book } = await takenBook();
    await setStatus(alice.id, UserStatus.SUSPENDED);
    await expectConflict(reservationsService.create(asStaff, { bookId: book.id, memberId: alice.id }), "MEMBER_NOT_ACTIVE");
    await (await getDataSource()).query(`UPDATE books SET archived_at = now() WHERE id = $1`, [book.id]);
    await expectConflict(reserve(bob, book.id), "BOOK_ARCHIVED");
  });

  it("staff must pass memberId (400); a member may not reserve for someone else (403); 404s", async () => {
    const { book } = await takenBook();
    await expect(reservationsService.create(asStaff, { bookId: book.id })).rejects.toMatchObject({
      statusCode: 400,
      code: "MEMBER_ID_REQUIRED",
    });
    await expect(reservationsService.create(asMember(alice), { bookId: book.id, memberId: bob.id })).rejects.toMatchObject({
      statusCode: 403,
    });
    // Passing their own id is fine.
    expect((await reservationsService.create(asMember(alice), { bookId: book.id, memberId: alice.id })).member.id).toBe(alice.id);
    const onBehalf = await reservationsService.create(asStaff, { bookId: book.id, memberId: bob.id });
    expect(onBehalf).toMatchObject({ member: { id: bob.id }, queuePosition: 2 });
    await expect(reservationsService.create(asStaff, { bookId: book.id, memberId: librarian.id })).rejects.toMatchObject({
      code: "MEMBER_NOT_FOUND",
    });
    await expect(reservationsService.create(asStaff, { bookId: 9999, memberId: carol.id })).rejects.toMatchObject({
      statusCode: 404,
      code: "BOOK_NOT_FOUND",
    });
  });
});

describe("cancel", () => {
  it("cancels a PENDING reservation; queue positions shift", async () => {
    const { book } = await takenBook();
    const a = await reserve(alice, book.id);
    await reserve(bob, book.id);
    const cancelled = await reservationsService.cancel(a.id, asMember(alice));
    expect(cancelled).toMatchObject({ status: "CANCELLED", queuePosition: null });
    const mine = await myRes(bob.id);
    expect(mine.data[0]?.queuePosition).toBe(1);
    await expectInvariant(book.id);
  });

  it("409 RESERVATION_NOT_CANCELLABLE for cancelled/fulfilled; 404 for another member's or unknown", async () => {
    const { book, holders } = await takenBook();
    const a = await reserve(alice, book.id);
    await expect(reservationsService.cancel(a.id, asMember(bob))).rejects.toMatchObject({
      statusCode: 404,
      code: "RESERVATION_NOT_FOUND",
    });
    await expect(reservationsService.cancel(9999, asMember(alice))).rejects.toMatchObject({ statusCode: 404 });
    await reservationsService.cancel(a.id, asMember(alice));
    await expectConflict(reservationsService.cancel(a.id, asMember(alice)), "RESERVATION_NOT_CANCELLABLE");

    // FULFILLED is not cancellable either.
    const b = await reserve(bob, book.id);
    await loansService.returnLoan(holders[0]!.loanId, librarian.id);
    await issue(bob.id, book.id);
    expect((await (await repo(Reservation)).findOneByOrFail({ id: b.id })).status).toBe("FULFILLED");
    await expectConflict(reservationsService.cancel(b.id, asMember(bob)), "RESERVATION_NOT_CANCELLABLE");
  });

  it("cancelling a READY hold passes the copy to the next ACTIVE member, notifies, keeps the invariant", async () => {
    const { book, holders } = await takenBook();
    const a = await reserve(alice, book.id);
    const b = await reserve(bob, book.id);
    await loansService.returnLoan(holders[0]!.loanId, librarian.id);
    expect(await queue(book.id)).toEqual([`${alice.id}:READY`, `${bob.id}:PENDING`]);
    await reservationsService.cancel(a.id, asMember(alice));
    expect(await queue(book.id)).toEqual([`${alice.id}:CANCELLED`, `${bob.id}:READY`]);
    expect(await expectInvariant(book.id)).toMatchObject({ available: 0, held: 1 });
    expect((await (await repo(Notification)).find({ where: { type: "RESERVATION_READY", userId: bob.id } })).length).toBe(1);
    await reservationsService.cancel(b.id, asMember(bob));
    expect(await expectInvariant(book.id)).toMatchObject({ available: 1, held: 0 });
  });

  it("a READY hold nobody else waits for returns to available", async () => {
    const { book, holders } = await takenBook();
    const a = await reserve(alice, book.id);
    await loansService.returnLoan(holders[0]!.loanId, librarian.id);
    expect(await bookCounts(book.id)).toMatchObject({ available: 0, held: 1 });
    await reservationsService.cancel(a.id, asMember(alice));
    expect(await expectInvariant(book.id)).toMatchObject({ available: 1, held: 0 });
  });
});

describe("promotion", () => {
  it("skips PENDING reservations of members who are not ACTIVE", async () => {
    const { book, holders } = await takenBook();
    await reserve(alice, book.id);
    await reserve(bob, book.id);
    await (await getDataSource()).query(`UPDATE users SET status = 'DEACTIVATED' WHERE id = $1`, [alice.id]);
    await loansService.returnLoan(holders[0]!.loanId, librarian.id);
    expect(await queue(book.id)).toEqual([`${alice.id}:PENDING`, `${bob.id}:READY`]);
  });

  it("with no eligible member the copy becomes available", async () => {
    const { book, holders } = await takenBook();
    await reserve(alice, book.id);
    await (await getDataSource()).query(`UPDATE users SET status = 'SUSPENDED' WHERE id = $1`, [alice.id]);
    await loansService.returnLoan(holders[0]!.loanId, librarian.id);
    expect(await expectInvariant(book.id)).toMatchObject({ available: 1, held: 0 });
  });

  it("PATCH /books copy increase offers each added copy to the queue first (FIFO, D-13)", async () => {
    const { book } = await takenBook(1);
    await reserve(alice, book.id);
    await reserve(bob, book.id);
    await reserve(carol, book.id);
    const updated = await booksService.updateBook(book.id, updateBookSchema.parse({ totalCopies: 3 }));
    expect(updated).toMatchObject({ totalCopies: 3, availableCopies: 0, queueLength: 1 });
    expect(await queue(book.id)).toEqual([`${alice.id}:READY`, `${bob.id}:READY`, `${carol.id}:PENDING`]);
    expect(await expectInvariant(book.id)).toMatchObject({ total: 3, available: 0, held: 2, open: 1 });

    const more = await booksService.updateBook(book.id, updateBookSchema.parse({ totalCopies: 5 }));
    expect(more).toMatchObject({ availableCopies: 1, queueLength: 0 });
    await expectInvariant(book.id);
  });

  it("copy decrease still shifts available and respects the in-use floor", async () => {
    const book = await createBook({ copies: 3 });
    await issue(alice.id, book.id);
    const less = await booksService.updateBook(book.id, updateBookSchema.parse({ totalCopies: 2 }));
    expect(less).toMatchObject({ totalCopies: 2, availableCopies: 1 });
    await issue(bob.id, book.id);
    await expect(booksService.updateBook(book.id, updateBookSchema.parse({ totalCopies: 1 }))).rejects.toMatchObject({
      code: "COPIES_BELOW_IN_USE",
    });
    await expectInvariant(book.id);
  });

  it("archive is refused while members wait or a copy is held", async () => {
    const { book, holders } = await takenBook();
    const r = await reserve(alice, book.id);
    await loansService.returnLoan(holders[0]!.loanId, librarian.id); // READY hold
    await expect(booksService.archive(book.id)).rejects.toMatchObject({ code: "BOOK_HAS_ACTIVE_LOANS_OR_RESERVATIONS" });
    await reservationsService.cancel(r.id, asMember(alice));
    expect((await booksService.archive(book.id)).archived).toBe(true);
  });
});

describe("member status hooks (D-32)", () => {
  it("suspending a member cancels PENDING and READY reservations and passes the held copy on", async () => {
    const { book, holders } = await takenBook();
    const other = await takenBook();
    await reserve(alice, book.id);
    await reserve(bob, book.id);
    await reserve(alice, other.book.id);
    await loansService.returnLoan(holders[0]!.loanId, librarian.id); // Alice holds `book`

    await setStatus(alice.id, UserStatus.SUSPENDED);
    expect(await queue(book.id)).toEqual([`${alice.id}:CANCELLED`, `${bob.id}:READY`]);
    expect(await queue(other.book.id)).toEqual([`${alice.id}:CANCELLED`]);
    expect(await expectInvariant(book.id)).toMatchObject({ held: 1, available: 0 });
    await expectInvariant(other.book.id);
  });

  it("deactivating a member through the staff service releases a held copy to available", async () => {
    const { book, holders } = await takenBook();
    await reserve(alice, book.id);
    await loansService.returnLoan(holders[0]!.loanId, librarian.id);
    const admin = await createLibrarian({ email: "admin@test.local", role: UserRole.ADMIN });
    await staffService.setStatus(admin.id, alice.id, { status: UserStatus.DEACTIVATED });
    expect(await expectInvariant(book.id)).toMatchObject({ available: 1, held: 0 });
  });

  it("member counts and ready reservations feed the lookup/profile", async () => {
    const { book, holders } = await takenBook();
    const other = await createBook({ copies: 2 });
    await issue(alice.id, other.id);
    await reserve(alice, book.id);
    await loansService.returnLoan(holders[0]!.loanId, librarian.id);
    const counts = await loadMemberCounts([alice.id, bob.id]);
    expect(counts.get(alice.id)).toEqual({ activeLoans: 1, unpaidFinesTotal: "0.00" });
    expect(counts.get(bob.id)).toEqual({ activeLoans: 0, unpaidFinesTotal: "0.00" });
    expect(await loadReservationCounts(alice.id)).toEqual({ pendingReservations: 0, readyReservations: 1 });
    const ready = await loadReadyReservations(alice.id);
    expect(ready).toHaveLength(1);
    expect(ready[0]).toMatchObject({ status: "READY", book: { id: book.id } });
    const lookup = await membersService.lookup({ q: "alice@test.local" });
    expect(lookup).toMatchObject({ activeLoans: 1, maxActiveLoans: 5 });
    expect(lookup.readyReservations).toHaveLength(1);
    expect((await membersService.getById(alice.id)).readyReservations).toBe(1);
  });
});

describe("lists", () => {
  it("staff list filters by status/book/member; my reservations are scoped to the member", async () => {
    const { book } = await takenBook();
    const second = await takenBook();
    await reserve(alice, book.id);
    await reserve(bob, book.id);
    await reserve(alice, second.book.id);
    expect((await listRes({ page: 1, limit: 10 })).total).toBe(3);
    expect((await listRes({ page: 1, limit: 10, bookId: book.id })).total).toBe(2);
    expect((await listRes({ page: 1, limit: 10, memberId: alice.id })).total).toBe(2);
    expect((await listRes({ page: 1, limit: 10, status: "READY" })).total).toBe(0);
    expect((await myRes(bob.id)).data.map((r) => r.member.id)).toEqual([bob.id]);
    expect((await listRes({ page: 1, limit: 1 })).totalPages).toBe(3);
  });
});

describe("concurrency", () => {
  it("reserve vs return racing: never a PENDING reservation beside an available copy", async () => {
    for (let round = 0; round < 6; round++) {
      const { book, holders } = await takenBook();
      const results = await Promise.allSettled([
        reserve(alice, book.id),
        loansService.returnLoan(holders[0]!.loanId, librarian.id),
      ]);
      expect(results[1]?.status).toBe("fulfilled");
      const counts = await expectInvariant(book.id);
      const pending = await (await repo(Reservation)).countBy({ bookId: book.id, status: "PENDING" });
      expect(counts.available > 0 && pending > 0).toBe(false);
      if (results[0]?.status === "rejected") {
        expect((results[0].reason as AppError).code).toBe("BOOK_AVAILABLE");
        expect(counts.available).toBe(1);
      } else {
        expect(await queue(book.id)).toEqual([`${alice.id}:READY`]);
        // Clean up for the next round: Alice drops the hold.
        const ready = await (await repo(Reservation)).findOneByOrFail({ bookId: book.id });
        await reservationsService.cancel(ready.id, asMember(alice));
      }
    }
  });

  it("concurrent reservations of one member for one book: exactly one is created", async () => {
    const { book } = await takenBook();
    const results = await Promise.allSettled([reserve(alice, book.id), reserve(alice, book.id), reserve(alice, book.id)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await (await repo(Reservation)).countBy({ bookId: book.id })).toBe(1);
  });

  it("concurrent suspension vs issue/return of a held copy: no deadlock, invariant intact", async () => {
    for (let round = 0; round < 8; round++) {
      const member = await createMember({ email: `racer${round}@test.local` });
      const { book, holders } = await takenBook();
      await reserve(member, book.id);
      await loansService.returnLoan(holders[0]!.loanId, librarian.id); // READY for `member`
      const results = await Promise.allSettled([issue(member.id, book.id), setStatus(member.id, UserStatus.SUSPENDED)]);
      for (const result of results) {
        if (result.status === "rejected") expect(result.reason).toBeInstanceOf(AppError); // never a 40P01 deadlock
      }
      await expectInvariant(book.id);
    }
  });

  it("concurrent suspension vs return that charges a fine: no deadlock", async () => {
    for (let round = 0; round < 8; round++) {
      const member = await createMember({ email: `late${round}@test.local` });
      const { book } = await takenBook(1);
      const other = await createBook({ copies: 1 });
      const loan = await issue(member.id, other.id);
      await reserve(member, book.id);
      await (await getDataSource()).query(`UPDATE loans SET due_date = '2000-01-01' WHERE id = $1`, [loan.id]);
      const results = await Promise.allSettled([
        loansService.returnLoan(loan.id, librarian.id),
        setStatus(member.id, UserStatus.SUSPENDED),
      ]);
      for (const result of results) {
        if (result.status === "rejected") expect(result.reason).toBeInstanceOf(AppError);
      }
      await expectInvariant(book.id);
      await expectInvariant(other.id);
    }
  });
});
