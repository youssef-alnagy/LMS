import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole, UserStatus } from "@/enums";
import { AuditLog } from "@/features/audit-log/server/audit-log.entity";
import { Fine } from "@/features/fines/server/fine.entity";
import { Notification } from "@/features/notifications/server/notification.entity";
import { reservationsService } from "@/features/reservations/server/reservations.service";
import { membersService } from "@/features/members/server/members.service";
import type { User } from "@/features/users/server/user.entity";
import { getDataSource, repo } from "@/lib/database/database";
import { AppError } from "@/lib/http/errors";
import { bookCounts, createBook, createLibrarian, createMember, expectInvariant, seedPolicy } from "../../../../test/circulation";
import { resetDatabase } from "../../../../test/db";
import { Loan } from "./loan.entity";
import { listLoansQuery, memberLoansQuery } from "../loans.schemas";
import { loansService } from "./loans.service";

const sendEmail = vi.hoisted(() => vi.fn(async () => true));
vi.mock("@/lib/email/mailer", () => ({ sendEmail }));

let librarian: User;
let alice: User;
let bob: User;

beforeEach(async () => {
  vi.useRealTimers();
  await resetDatabase();
  sendEmail.mockReset();
  sendEmail.mockResolvedValue(true);
  await seedPolicy();
  librarian = await createLibrarian({ email: "lib@test.local" });
  alice = await createMember({ email: "alice@test.local", fullName: "Alice" });
  bob = await createMember({ email: "bob@test.local", fullName: "Bob" });
});
afterEach(() => vi.useRealTimers());

/** Library "today" is controlled through the Date clock only (timers stay real). */
function setToday(isoInstant: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(isoInstant));
}

async function expectConflict(promise: Promise<unknown>, code: string, details?: Record<string, unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(AppError);
  expect(error).toMatchObject({ statusCode: 409, code });
  if (details) expect((error as AppError).details).toMatchObject(details);
}

const listLoans = (q: Record<string, unknown>) => loansService.list(listLoansQuery.parse(q));
const memberLoans = (id: number, scope: "current" | "history") =>
  loansService.listForMember(id, memberLoansQuery.parse({ scope }));
const issue = (memberId: number, bookId: number) => loansService.issue(librarian.id, { memberId, bookId });
const status = async (memberId: number, s: "ACTIVE" | "SUSPENDED" | "DEACTIVATED") =>
  membersService.setStatus(memberId, { status: s });

describe("issue", () => {
  it("issues a loan: due date, copy count, audit row, notification", async () => {
    setToday("2026-03-01T09:00:00Z");
    const book = await createBook({ title: "Dune", copies: 2 });
    const loan = await loansService.issue(librarian.id, { memberId: alice.id, isbn: book.isbn });

    expect(loan).toMatchObject({
      book: { id: book.id, title: "Dune", isbn: book.isbn },
      member: { id: alice.id, fullName: "Alice" },
      issuedBy: { id: librarian.id },
      issueDate: "2026-03-01",
      dueDate: "2026-03-15",
      returnDate: null,
      renewalCount: 0,
      status: "ACTIVE",
      isOverdue: false,
    });
    expect(await expectInvariant(book.id)).toMatchObject({ available: 1, open: 1 });

    const audit = await (await repo(AuditLog)).find();
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ action: "LOAN_ISSUED", actorId: librarian.id, entityType: "loan", entityId: loan.id });

    const notes = await (await repo(Notification)).find();
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ userId: alice.id, type: "LOAN_ISSUED", link: "/my/loans", isRead: false });
    expect(notes[0]?.message).toContain("Dune");
    expect(notes[0]?.emailSentAt).not.toBeNull();
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect((sendEmail.mock.calls as unknown as [unknown][])[0]?.[0]).toMatchObject({ to: "alice@test.local" });
  });

  it("returns 404 for a staff id as member and for an unknown book", async () => {
    const book = await createBook();
    await expect(issue(librarian.id, book.id)).rejects.toMatchObject({ statusCode: 404, code: "MEMBER_NOT_FOUND" });
    await expect(issue(alice.id, 9999)).rejects.toMatchObject({ statusCode: 404, code: "BOOK_NOT_FOUND" });
    await expect(
      loansService.issue(librarian.id, { memberId: alice.id, isbn: "9780000000002" }),
    ).rejects.toMatchObject({ statusCode: 404, code: "BOOK_NOT_FOUND" });
  });

  it("409 MEMBER_NOT_ACTIVE for a suspended member", async () => {
    const book = await createBook();
    await status(alice.id, UserStatus.SUSPENDED);
    await expectConflict(issue(alice.id, book.id), "MEMBER_NOT_ACTIVE");
    expect((await bookCounts(book.id)).available).toBe(1);
  });

  it("409 LOAN_LIMIT_REACHED with details.max, counting ACTIVE and OVERDUE loans", async () => {
    await seedPolicy({ maxActiveLoans: 2 });
    const [a, b, c] = [await createBook(), await createBook(), await createBook()];
    await issue(alice.id, a.id);
    const second = await issue(alice.id, b.id);
    await (await getDataSource()).query(`UPDATE loans SET status = 'OVERDUE' WHERE id = $1`, [second.id]);
    await expectConflict(issue(alice.id, c!.id), "LOAN_LIMIT_REACHED", { max: 2 });
  });

  it("409 MEMBER_HAS_UNPAID_FINES with details.unpaidTotal", async () => {
    const [a, b] = [await createBook(), await createBook()];
    setToday("2026-03-01T09:00:00Z");
    const loan = await issue(alice.id, a.id);
    setToday("2026-03-20T09:00:00Z"); // due 03-15 → 5 days late → 10.00
    await loansService.returnLoan(loan.id, librarian.id);
    await expectConflict(issue(alice.id, b.id), "MEMBER_HAS_UNPAID_FINES", { unpaidTotal: "10.00" });
  });

  it("409 BOOK_ARCHIVED", async () => {
    const book = await createBook();
    await (await getDataSource()).query(`UPDATE books SET archived_at = now() WHERE id = $1`, [book.id]);
    await expectConflict(issue(alice.id, book.id), "BOOK_ARCHIVED");
  });

  it("409 NO_COPY_AVAILABLE with canReserve true, false when the member already waits", async () => {
    const book = await createBook({ copies: 1 });
    await issue(alice.id, book.id);
    await expectConflict(issue(bob.id, book.id), "NO_COPY_AVAILABLE", { canReserve: true });
    await reservationsService.create({ id: bob.id, role: UserRole.MEMBER }, { bookId: book.id });
    await expectConflict(issue(bob.id, book.id), "NO_COPY_AVAILABLE", { canReserve: false });
    // Alice already has the book on loan: she cannot reserve it either.
    await expectConflict(issue(alice.id, book.id), "NO_COPY_AVAILABLE", { canReserve: false });
  });

  it("applies the rules in the documented order", async () => {
    await seedPolicy({ maxActiveLoans: 1 });
    const [a, b] = [await createBook(), await createBook()];
    await issue(alice.id, a.id);
    await (await getDataSource()).query(`UPDATE books SET archived_at = now() WHERE id = $1`, [b.id]);
    await expectConflict(issue(alice.id, b.id), "LOAN_LIMIT_REACHED"); // before BOOK_ARCHIVED
    await status(alice.id, UserStatus.SUSPENDED);
    await expectConflict(issue(alice.id, b.id), "MEMBER_NOT_ACTIVE"); // before LOAN_LIMIT_REACHED
  });

  it("a member's READY hold takes precedence: the hold is fulfilled and the count is not decremented twice", async () => {
    const book = await createBook({ copies: 1 });
    const first = await issue(alice.id, book.id);
    await reservationsService.create({ id: bob.id, role: UserRole.MEMBER }, { bookId: book.id });
    await loansService.returnLoan(first.id, librarian.id); // held for Bob
    expect(await expectInvariant(book.id)).toMatchObject({ available: 0, held: 1, open: 0 });

    const carol = await createMember({ email: "carol@test.local" });
    await expectConflict(issue(carol.id, book.id), "NO_COPY_AVAILABLE"); // the held copy is not for Carol

    const loan = await issue(bob.id, book.id);
    expect(await expectInvariant(book.id)).toMatchObject({ available: 0, held: 0, open: 1 });
    const rows: { status: string; loan_id: number }[] = await (await getDataSource()).query(
      `SELECT status, loan_id FROM reservations WHERE member_id = $1`,
      [bob.id],
    );
    expect(rows).toEqual([{ status: "FULFILLED", loan_id: loan.id }]);
  });
});

describe("return", () => {
  it("returns on time: no fine, copy released, audit written", async () => {
    setToday("2026-03-01T09:00:00Z");
    const book = await createBook({ copies: 1 });
    const loan = await issue(alice.id, book.id);
    setToday("2026-03-10T09:00:00Z");
    const result = await loansService.returnLoan(loan.id, librarian.id);

    expect(result.loan).toMatchObject({ status: "RETURNED", returnDate: "2026-03-10", isOverdue: false });
    expect(result.fine).toBeNull();
    expect(result.heldForReservation).toBeNull();
    expect(await expectInvariant(book.id)).toMatchObject({ available: 1, open: 0 });
    const audit = await (await repo(AuditLog)).find({ where: { action: "LOAN_RETURNED" } });
    expect(audit).toHaveLength(1);
    expect(await (await repo(Fine)).count()).toBe(0);
  });

  it("creates a fine for a late return (days × rate) and notifies FINE_CREATED", async () => {
    setToday("2026-03-01T09:00:00Z");
    const book = await createBook({ title: "Dune" });
    const loan = await issue(alice.id, book.id);
    setToday("2026-03-21T09:00:00Z"); // due 03-15 → 6 days late → 12.00
    const result = await loansService.returnLoan(loan.id, librarian.id);

    expect(result.fine).toMatchObject({
      loanId: loan.id,
      amount: "12.00",
      status: "UNPAID",
      reason: "Returned 6 days late",
      member: { id: alice.id },
      book: { id: book.id, title: "Dune" },
    });
    const notes = await (await repo(Notification)).find({ where: { type: "FINE_CREATED" } });
    expect(notes).toHaveLength(1);
    expect(notes[0]?.message).toContain("12.00");
    expect(notes[0]?.link).toBe("/my/fines");
  });

  it("caps the fine at fine_cap", async () => {
    await seedPolicy({ dailyFineRate: "2.00", fineCap: "10.00" });
    setToday("2026-03-01T09:00:00Z");
    const book = await createBook();
    const loan = await issue(alice.id, book.id);
    setToday("2026-06-01T09:00:00Z");
    const result = await loansService.returnLoan(loan.id, librarian.id);
    expect(result.fine?.amount).toBe("10.00");
  });

  it("creates no fine row when the amount is 0 (rate 0)", async () => {
    await seedPolicy({ dailyFineRate: "0.00" });
    setToday("2026-03-01T09:00:00Z");
    const book = await createBook();
    const loan = await issue(alice.id, book.id);
    setToday("2026-03-30T09:00:00Z");
    const result = await loansService.returnLoan(loan.id, librarian.id);
    expect(result.fine).toBeNull();
    expect(await (await repo(Fine)).count()).toBe(0);
    expect(await (await repo(Notification)).count({ where: { type: "FINE_CREATED" } })).toBe(0);
  });

  it("uses the member's language for the fine reason", async () => {
    const arabic = await createMember({ email: "ar@test.local", preferredLanguage: "ar" });
    setToday("2026-03-01T09:00:00Z");
    const book = await createBook();
    const loan = await issue(arabic.id, book.id);
    setToday("2026-03-18T09:00:00Z");
    const result = await loansService.returnLoan(loan.id, librarian.id);
    expect(result.fine?.reason).toMatch(/[؀-ۿ]/);
    expect(result.fine?.reason).toContain("3");
  });

  it("409 LOAN_NOT_ACTIVE when already returned; 404 for an unknown loan", async () => {
    const book = await createBook();
    const loan = await issue(alice.id, book.id);
    await loansService.returnLoan(loan.id, librarian.id);
    await expectConflict(loansService.returnLoan(loan.id, librarian.id), "LOAN_NOT_ACTIVE");
    await expect(loansService.returnLoan(9999, librarian.id)).rejects.toMatchObject({ statusCode: 404, code: "LOAN_NOT_FOUND" });
    expect(await expectInvariant(book.id)).toMatchObject({ available: 1 });
  });

  it("returns an OVERDUE loan and charges the fine", async () => {
    setToday("2026-03-01T09:00:00Z");
    const book = await createBook();
    const loan = await issue(alice.id, book.id);
    await (await getDataSource()).query(`UPDATE loans SET status = 'OVERDUE' WHERE id = $1`, [loan.id]);
    setToday("2026-03-17T09:00:00Z");
    const result = await loansService.returnLoan(loan.id, librarian.id);
    expect(result.fine?.amount).toBe("4.00");
    expect(result.loan.status).toBe("RETURNED");
  });

  it("holds the copy for the first queued ACTIVE member and reports it; skips non-ACTIVE members", async () => {
    const book = await createBook({ copies: 1 });
    const carol = await createMember({ email: "carol@test.local" });
    const loan = await issue(alice.id, book.id);
    const bobRes = await reservationsService.create({ id: bob.id, role: UserRole.MEMBER }, { bookId: book.id });
    const carolRes = await reservationsService.create({ id: carol.id, role: UserRole.MEMBER }, { bookId: book.id });
    expect([bobRes.queuePosition, carolRes.queuePosition]).toEqual([1, 2]);
    // Bob becomes ineligible without going through the service (e.g. a stale PENDING row).
    await (await getDataSource()).query(`UPDATE users SET status = 'SUSPENDED' WHERE id = $1`, [bob.id]);

    const result = await loansService.returnLoan(loan.id, librarian.id);
    expect(result.heldForReservation).toMatchObject({ id: carolRes.id, status: "READY", member: { id: carol.id } });
    expect(result.heldForReservation?.expiresAt).not.toBeNull();
    expect(await expectInvariant(book.id)).toMatchObject({ available: 0, held: 1 });
    const ready = await (await repo(Notification)).find({ where: { type: "RESERVATION_READY" } });
    expect(ready.map((n) => n.userId)).toEqual([carol.id]);
  });

  it("sets the hold expiry to now + reservation_hold_days", async () => {
    await seedPolicy({ reservationHoldDays: 5 });
    setToday("2026-03-01T09:00:00Z");
    const book = await createBook({ copies: 1 });
    const loan = await issue(alice.id, book.id);
    await reservationsService.create({ id: bob.id, role: UserRole.MEMBER }, { bookId: book.id });
    const result = await loansService.returnLoan(loan.id, librarian.id);
    expect(result.heldForReservation?.expiresAt).toBe("2026-03-06T09:00:00.000Z");
  });
});

describe("renew", () => {
  it("extends the due date by one loan period, counts the renewal and resets the reminder flag", async () => {
    setToday("2026-03-01T09:00:00Z");
    const book = await createBook();
    const loan = await issue(alice.id, book.id);
    await (await repo(Loan)).update({ id: loan.id }, { dueReminderSentAt: new Date() });

    const renewed = await loansService.renew(loan.id, { id: alice.id, role: UserRole.MEMBER });
    expect(renewed).toMatchObject({ dueDate: "2026-03-29", renewalCount: 1, status: "ACTIVE" });
    expect((await (await repo(Loan)).findOneByOrFail({ id: loan.id })).dueReminderSentAt).toBeNull();

    const byStaff = await loansService.renew(loan.id, { id: librarian.id, role: UserRole.LIBRARIAN });
    expect(byStaff).toMatchObject({ dueDate: "2026-04-12", renewalCount: 2 });
  });

  it("409 RENEWAL_LIMIT_REACHED with details.max", async () => {
    const book = await createBook();
    const loan = await issue(alice.id, book.id);
    const actor = { id: alice.id, role: UserRole.MEMBER };
    await loansService.renew(loan.id, actor);
    await loansService.renew(loan.id, actor);
    await expectConflict(loansService.renew(loan.id, actor), "RENEWAL_LIMIT_REACHED", { max: 2 });
  });

  it("409 LOAN_OVERDUE when past the due date (ACTIVE) or flagged OVERDUE", async () => {
    setToday("2026-03-01T09:00:00Z");
    const book = await createBook();
    const loan = await issue(alice.id, book.id);
    setToday("2026-03-16T09:00:00Z");
    await expectConflict(loansService.renew(loan.id, { id: alice.id, role: UserRole.MEMBER }), "LOAN_OVERDUE");
    setToday("2026-03-10T09:00:00Z");
    await (await getDataSource()).query(`UPDATE loans SET status = 'OVERDUE' WHERE id = $1`, [loan.id]);
    await expectConflict(loansService.renew(loan.id, { id: librarian.id, role: UserRole.LIBRARIAN }), "LOAN_OVERDUE");
  });

  it("409 LOAN_NOT_ACTIVE for a returned loan", async () => {
    const book = await createBook();
    const loan = await issue(alice.id, book.id);
    await loansService.returnLoan(loan.id, librarian.id);
    await expectConflict(loansService.renew(loan.id, { id: alice.id, role: UserRole.MEMBER }), "LOAN_NOT_ACTIVE");
  });

  it("409 BOOK_RESERVED_BY_OTHER when another member waits (PENDING) or holds (READY)", async () => {
    const book = await createBook({ copies: 2 });
    const l1 = await issue(alice.id, book.id);
    await issue(bob.id, book.id);
    const carol = await createMember({ email: "carol@test.local" });
    await reservationsService.create({ id: carol.id, role: UserRole.MEMBER }, { bookId: book.id });
    await expectConflict(loansService.renew(l1.id, { id: alice.id, role: UserRole.MEMBER }), "BOOK_RESERVED_BY_OTHER");
    await expectConflict(loansService.renew(l1.id, { id: librarian.id, role: UserRole.LIBRARIAN }), "BOOK_RESERVED_BY_OTHER");
    // After a return the reservation is READY: still blocks the other loan's renewal.
    await loansService.returnLoan(l1.id, librarian.id);
    const bobLoan = (await memberLoans(bob.id, "current")).data[0]!;
    await expectConflict(loansService.renew(bobLoan.id, { id: bob.id, role: UserRole.MEMBER }), "BOOK_RESERVED_BY_OTHER");
  });

  it("409 MEMBER_NOT_ACTIVE for a suspended member (D-25)", async () => {
    const book = await createBook();
    const loan = await issue(alice.id, book.id);
    await status(alice.id, UserStatus.SUSPENDED);
    await expectConflict(loansService.renew(loan.id, { id: librarian.id, role: UserRole.LIBRARIAN }), "MEMBER_NOT_ACTIVE");
  });

  it("does not block renewal on unpaid fines (S-13)", async () => {
    const [a, b] = [await createBook(), await createBook()];
    setToday("2026-03-01T09:00:00Z");
    const keep = await issue(alice.id, a.id);
    const late = await issue(alice.id, b.id);
    setToday("2026-03-16T09:00:00Z");
    await loansService.returnLoan(late.id, librarian.id); // 1 day late → unpaid fine
    expect(await (await repo(Fine)).count({ where: { memberId: alice.id, status: "UNPAID" } })).toBe(1);
    setToday("2026-03-14T09:00:00Z");
    expect(await loansService.renew(keep.id, { id: alice.id, role: UserRole.MEMBER })).toMatchObject({ renewalCount: 1 });
  });

  it("a member renewing someone else's loan gets 404 LOAN_NOT_FOUND", async () => {
    const book = await createBook();
    const loan = await issue(bob.id, book.id);
    await expect(loansService.renew(loan.id, { id: alice.id, role: UserRole.MEMBER })).rejects.toMatchObject({
      statusCode: 404,
      code: "LOAN_NOT_FOUND",
    });
    await expect(loansService.renew(9999, { id: alice.id, role: UserRole.MEMBER })).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("lookups and lists", () => {
  it("getById: staff or owner; another member gets 404", async () => {
    const book = await createBook();
    const loan = await issue(alice.id, book.id);
    expect((await loansService.getById(loan.id, { id: alice.id, role: UserRole.MEMBER })).id).toBe(loan.id);
    expect((await loansService.getById(loan.id, { id: librarian.id, role: UserRole.LIBRARIAN })).id).toBe(loan.id);
    await expect(loansService.getById(loan.id, { id: bob.id, role: UserRole.MEMBER })).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it("activeLookup: by loan number, by ISBN (all open loans), 404 NO_ACTIVE_LOAN", async () => {
    const book = await createBook({ copies: 2 });
    const l1 = await issue(alice.id, book.id);
    const l2 = await issue(bob.id, book.id);
    expect((await loansService.activeLookup(String(l1.id))).map((l) => l.id)).toEqual([l1.id]);
    const byIsbn = await loansService.activeLookup(book.isbn);
    expect(byIsbn.map((l) => l.id).sort()).toEqual([l1.id, l2.id].sort());
    await loansService.returnLoan(l1.id, librarian.id);
    await expect(loansService.activeLookup(String(l1.id))).rejects.toMatchObject({ statusCode: 404, code: "NO_ACTIVE_LOAN" });
    expect((await loansService.activeLookup(book.isbn)).map((l) => l.id)).toEqual([l2.id]);
    await expect(loansService.activeLookup("9999999")).rejects.toMatchObject({ code: "NO_ACTIVE_LOAN" });
  });

  it("lists with filters, search, paging and the member scopes", async () => {
    const dune = await createBook({ title: "Dune" });
    const emma = await createBook({ title: "Emma" });
    const l1 = await issue(alice.id, dune.id);
    await issue(bob.id, emma.id);
    await loansService.returnLoan(l1.id, librarian.id);

    const all = await listLoans({ page: 1, limit: 10 });
    expect(all.total).toBe(2);
    expect((await listLoans({ page: 1, limit: 10, status: "RETURNED" })).data.map((l) => l.id)).toEqual([l1.id]);
    expect((await listLoans({ page: 1, limit: 10, search: "emma" })).total).toBe(1);
    expect((await listLoans({ page: 1, limit: 10, search: "alice" })).total).toBe(1);
    expect((await listLoans({ page: 1, limit: 10, search: dune.isbn })).total).toBe(1);
    expect((await listLoans({ page: 1, limit: 10, search: String(l1.id) })).data.map((l) => l.id)).toContain(l1.id);
    expect((await listLoans({ page: 1, limit: 1 })).totalPages).toBe(2);
    expect((await listLoans({ page: 1, limit: 10, memberId: bob.id })).total).toBe(1);

    expect((await memberLoans(alice.id, "current")).total).toBe(0);
    expect((await memberLoans(alice.id, "history")).total).toBe(1);
    expect((await memberLoans(bob.id, "current")).total).toBe(1);
  });

  it("shows an ACTIVE loan past its due date as overdue", async () => {
    setToday("2026-03-01T09:00:00Z");
    const book = await createBook();
    const loan = await issue(alice.id, book.id);
    setToday("2026-03-20T09:00:00Z");
    expect((await loansService.getById(loan.id, { id: alice.id, role: UserRole.MEMBER })).isOverdue).toBe(true);
  });

  it("status=OVERDUE lists exactly what the dashboard counts (stored OVERDUE or ACTIVE past due); ACTIVE excludes them", async () => {
    setToday("2026-03-01T09:00:00Z");
    const [a, b, c] = [await createBook(), await createBook(), await createBook()];
    const flipped = await issue(alice.id, a.id);
    const stillActivePastDue = await issue(bob.id, b.id);
    await (await getDataSource()).query(`UPDATE loans SET status = 'OVERDUE' WHERE id = $1`, [flipped.id]);
    setToday("2026-03-10T09:00:00Z");
    const notDue = await issue(alice.id, c.id);
    setToday("2026-03-20T09:00:00Z");

    const overdue = await listLoans({ page: 1, limit: 10, status: "OVERDUE" });
    expect(overdue.data.map((l) => l.id).sort()).toEqual([flipped.id, stillActivePastDue.id].sort());
    expect((await loansService.overdueSummary("2026-03-20", 10)).count).toBe(overdue.total);
    const active = await listLoans({ page: 1, limit: 10, status: "ACTIVE" });
    expect(active.data.map((l) => l.id)).toEqual([notDue.id]);
  });
});

describe("notifications", () => {
  it("renders each notification in the recipient's language (ar vs en) and emails it", async () => {
    const arabic = await createMember({ email: "ar@test.local", preferredLanguage: "ar", fullName: "سارة" });
    const [b1, b2] = [await createBook({ title: "Dune" }), await createBook({ title: "Emma" })];
    await issue(arabic.id, b1.id);
    await issue(alice.id, b2.id);

    const rows = await (await repo(Notification)).find({ order: { id: "ASC" } });
    expect(rows).toHaveLength(2);
    expect(rows[0]?.message).toMatch(/[؀-ۿ]/);
    expect(rows[0]?.message).toContain("Dune");
    expect(rows[1]?.message).not.toMatch(/[؀-ۿ]/);
    expect(rows[1]?.message).toContain("Emma");

    const [arEmail, enEmail] = (sendEmail.mock.calls as unknown as [unknown][]).map((c) => c[0] as { to: string; subject: string; html: string });
    expect(arEmail).toMatchObject({ to: "ar@test.local" });
    expect(arEmail?.html).toContain('dir="rtl"');
    expect(arEmail?.subject).toMatch(/[؀-ۿ]/);
    expect(enEmail?.html).toContain('dir="ltr"');
    expect(enEmail?.html).toContain("/en/my/loans");
  });

  it("an email failure (throwing or false) never rolls back the business operation", async () => {
    sendEmail.mockRejectedValue(new Error("smtp down"));
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const book = await createBook({ copies: 2 });
    const loan = await issue(alice.id, book.id);
    expect(loan.status).toBe("ACTIVE");
    expect(await (await repo(Loan)).count()).toBe(1);
    let note = await (await repo(Notification)).findOneByOrFail({ userId: alice.id });
    expect(note.emailSentAt).toBeNull();

    sendEmail.mockResolvedValue(false);
    const second = await issue(bob.id, book.id);
    expect(second.status).toBe("ACTIVE");
    note = await (await repo(Notification)).findOneByOrFail({ userId: bob.id });
    expect(note.emailSentAt).toBeNull();
    errors.mockRestore();
  });

  it("rolls the notification back with a failed operation", async () => {
    const book = await createBook();
    await issue(alice.id, book.id);
    await expectConflict(issue(bob.id, book.id), "NO_COPY_AVAILABLE");
    expect(await (await repo(Notification)).count({ where: { userId: bob.id } })).toBe(0);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });
});

describe("concurrency", () => {
  it("two concurrent issues of the last copy: exactly one succeeds", async () => {
    const book = await createBook({ copies: 1 });
    const results = await Promise.allSettled([issue(alice.id, book.id), issue(bob.id, book.id)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toMatchObject({ statusCode: 409, code: "NO_COPY_AVAILABLE" });
    expect(await expectInvariant(book.id)).toMatchObject({ available: 0, open: 1 });
    expect(await (await repo(Loan)).count()).toBe(1);
  });

  it("many concurrent issues never oversubscribe copies", async () => {
    const book = await createBook({ copies: 3 });
    const members = await Promise.all(Array.from({ length: 8 }, (_, i) => createMember({ email: `m${i}@test.local` })));
    const results = await Promise.allSettled(members.map((m) => issue(m.id, book.id)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(3);
    expect(await expectInvariant(book.id)).toMatchObject({ available: 0, open: 3 });
  });

  it("concurrent issues of different books to one member cannot exceed the loan limit", async () => {
    await seedPolicy({ maxActiveLoans: 1 });
    const books = [await createBook(), await createBook(), await createBook()];
    const results = await Promise.allSettled(books.map((b) => issue(alice.id, b.id)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const r of results) {
      if (r.status === "rejected") expect(r.reason).toMatchObject({ code: "LOAN_LIMIT_REACHED" });
    }
    expect(await (await repo(Loan)).count()).toBe(1);
  });

  it("concurrent return vs return of the same loan: one succeeds, one LOAN_NOT_ACTIVE; copy released once", async () => {
    const book = await createBook({ copies: 1 });
    const loan = await issue(alice.id, book.id);
    const results = await Promise.allSettled([
      loansService.returnLoan(loan.id, librarian.id),
      loansService.returnLoan(loan.id, librarian.id),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await expectInvariant(book.id)).toMatchObject({ available: 1, open: 0 });
  });
});
