import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole, UserStatus } from "@/enums";
import { finesService } from "@/features/fines/server/fines.service";
import { loansService } from "@/features/loans/server/loans.service";
import { reservationsService } from "@/features/reservations/server/reservations.service";
import type { User } from "@/features/users/server/user.entity";
import { booksService } from "@/features/books/server/books.service";
import { insertUser } from "../../../../test/people";
import { createBook, createLibrarian, createMember, seedPolicy } from "../../../../test/circulation";
import { resetDatabase } from "../../../../test/db";
import { dashboardService } from "./dashboard.service";

vi.mock("@/lib/email/mailer", () => ({ sendEmail: vi.fn(async () => true) }));

let librarian: User;
let alice: User;
let bob: User;

beforeEach(async () => {
  vi.useRealTimers();
  await resetDatabase();
  await seedPolicy({ maxActiveLoans: 50, dailyFineRate: "1.00" });
  librarian = await createLibrarian({ email: "lib@test.local" });
  alice = await createMember({ email: "alice@test.local", fullName: "Alice" });
  bob = await createMember({ email: "bob@test.local", fullName: "Bob" });
});
afterEach(() => vi.useRealTimers());

function setNow(isoInstant: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(isoInstant));
}
const issue = (memberId: number, bookId: number) => loansService.issue(librarian.id, { memberId, bookId });
const asMember = (u: User) => ({ id: u.id, role: UserRole.MEMBER });

describe("dashboardService.staff", () => {
  it("is all zeros and empty lists on an empty library", async () => {
    expect(await dashboardService.staff(UserRole.LIBRARIAN)).toEqual({
      today: { issued: 0, returned: 0 },
      activeLoansCount: 0,
      overdueCount: 0,
      overdueLoans: [],
      pendingMembers: [],
      pendingMembersCount: 0,
      readyReservationsCount: 0,
      readyReservations: [],
      unpaidFines: { total: "0.00", count: 0 },
      recentActivity: [],
    });
    expect(await dashboardService.staff(UserRole.ADMIN)).toMatchObject({
      library: { titles: 0, copiesTotal: 0, copiesAvailable: 0, activeMembers: 2, activeLibrarians: 1, activeAdmins: 0 },
    });
  });

  it("counts today's issued and returned loans by the library calendar day, not the UTC day", async () => {
    // 2026-03-10 22:30 UTC is already 2026-03-11 00:30 in Cairo (UTC+2).
    const [a, b, c] = [await createBook({ title: "A" }), await createBook({ title: "B" }), await createBook({ title: "C" })];
    setNow("2026-03-10T10:00:00Z");
    const yesterday = await issue(alice.id, a.id);
    setNow("2026-03-10T22:30:00Z");
    await issue(alice.id, b.id);
    await issue(bob.id, c.id);
    await loansService.returnLoan(yesterday.id, librarian.id);

    expect(await dashboardService.staff(UserRole.LIBRARIAN)).toMatchObject({ today: { issued: 2, returned: 1 } });
    setNow("2026-03-10T21:59:00Z"); // still 03-10 in Cairo
    expect(await dashboardService.staff(UserRole.LIBRARIAN)).toMatchObject({ today: { issued: 1, returned: 0 } });
    setNow("2026-03-12T10:00:00Z");
    expect(await dashboardService.staff(UserRole.LIBRARIAN)).toMatchObject({ today: { issued: 0, returned: 0 } });
  });

  it("lists at most 10 overdue loans, oldest due first, with the full count; returned and not-yet-due loans are excluded", async () => {
    const books = await Promise.all(Array.from({ length: 13 }, (_, i) => createBook({ title: `Book ${i}` })));
    // Issue on 2026-01-01 … 2026-01-12 (due 14 days later), in reverse so ids do not follow due dates.
    const loans = [];
    for (let day = 12; day >= 1; day--) {
      setNow(`2026-01-${String(day).padStart(2, "0")}T09:00:00Z`);
      loans.push(await issue(day % 2 ? alice.id : bob.id, books[12 - day]!.id));
    }
    setNow("2026-02-20T09:00:00Z");
    const notDue = await issue(alice.id, books[12]!.id); // due 03-06
    const returned = loans.find((l) => l.issueDate === "2026-01-01")!;
    await loansService.returnLoan(returned.id, librarian.id);
    expect(notDue.dueDate).toBe("2026-03-06");

    setNow("2026-02-21T09:00:00Z");
    const dashboard = await dashboardService.staff(UserRole.LIBRARIAN);
    expect(dashboard.overdueCount).toBe(11); // 12 overdue minus the returned one
    expect(dashboard.overdueLoans).toHaveLength(10);
    const dues = dashboard.overdueLoans.map((l) => l.dueDate);
    expect(dues).toEqual([...dues].sort());
    expect(dues[0]).toBe("2026-01-16"); // Jan 2 + 14 (Jan 1 was returned)
    expect(dashboard.overdueLoans.every((l) => l.isOverdue)).toBe(true);
    expect(dashboard.overdueLoans.map((l) => l.id)).not.toContain(returned.id);
    expect(dashboard.overdueLoans.map((l) => l.id)).not.toContain(notDue.id);
  });

  it("counts a loan flipped to OVERDUE by the job and one whose due date passed but is still ACTIVE", async () => {
    const [a, b] = [await createBook(), await createBook()];
    setNow("2026-01-01T09:00:00Z");
    const first = await issue(alice.id, a.id);
    await issue(bob.id, b.id);
    const { getDataSource } = await import("@/lib/database/database");
    await (await getDataSource()).query(`UPDATE loans SET status = 'OVERDUE' WHERE id = $1`, [first.id]);
    setNow("2026-02-01T09:00:00Z");
    expect((await dashboardService.staff(UserRole.LIBRARIAN)).overdueCount).toBe(2);
  });

  it("counts pending members in full, lists the 10 oldest registrations, and ignores other statuses", async () => {
    const pending: User[] = [];
    for (let i = 0; i < 12; i++) pending.push(await createMember({ email: `p${i}@test.local`, fullName: `Pending ${i}`, status: UserStatus.PENDING }));
    await createMember({ email: "sus@test.local", status: UserStatus.SUSPENDED });
    const dashboard = await dashboardService.staff(UserRole.LIBRARIAN);
    expect(dashboard.pendingMembersCount).toBe(12);
    expect(dashboard.pendingMembers).toHaveLength(10);
    expect(dashboard.pendingMembers.map((m) => m.id)).toEqual(pending.slice(0, 10).map((m) => m.id));
    expect(dashboard.pendingMembers[0]).toMatchObject({ fullName: "Pending 0", status: "PENDING", role: "MEMBER" });
    expect(dashboard.pendingMembers[0]).not.toHaveProperty("passwordHash");
  });

  it("counts READY reservations only and lists them with their hold expiry, soonest first", async () => {
    const book = await createBook({ title: "Dune" });
    const loan = await issue(alice.id, book.id);
    await reservationsService.create(asMember(bob), { bookId: book.id });
    const before = await dashboardService.staff(UserRole.LIBRARIAN);
    expect(before.readyReservationsCount).toBe(0);
    expect(before.readyReservations).toEqual([]);
    await loansService.returnLoan(loan.id, librarian.id); // the copy is held for Bob
    const after = await dashboardService.staff(UserRole.LIBRARIAN);
    expect(after.readyReservationsCount).toBe(1);
    expect(after.readyReservations).toMatchObject([{ status: "READY", book: { title: "Dune" }, member: { id: bob.id } }]);
    expect(after.readyReservations[0]?.expiresAt).not.toBeNull();
  });

  it("counts loans currently out (ACTIVE and OVERDUE), not returned ones", async () => {
    const [a, b, c] = [await createBook(), await createBook(), await createBook()];
    const first = await issue(alice.id, a.id);
    await issue(alice.id, b.id);
    await issue(bob.id, c.id);
    await loansService.returnLoan(first.id, librarian.id);
    expect((await dashboardService.staff(UserRole.LIBRARIAN)).activeLoansCount).toBe(2);
  });

  it("totals every member's UNPAID fines; paid fines are not counted", async () => {
    const [a, b] = [await createBook(), await createBook()];
    setNow("2026-01-01T09:00:00Z");
    const first = await issue(alice.id, a.id);
    const second = await issue(bob.id, b.id);
    setNow("2026-01-20T09:00:00Z"); // 5 days late at 1.00
    const { fine } = await loansService.returnLoan(first.id, librarian.id);
    await loansService.returnLoan(second.id, librarian.id);
    expect((await dashboardService.staff(UserRole.LIBRARIAN)).unpaidFines).toEqual({ total: "10.00", count: 2 });
    await finesService.pay(fine!.id, librarian.id);
    expect((await dashboardService.staff(UserRole.LIBRARIAN)).unpaidFines).toEqual({ total: "5.00", count: 1 });
  });

  it("gives recent activity newest first with the names resolved; librarians see circulation only, admins everything", async () => {
    const dune = await createBook({ title: "Dune" });
    const loan = await issue(alice.id, dune.id);
    await loansService.returnLoan(loan.id, librarian.id);
    const admin = await insertUser({ role: UserRole.ADMIN, status: UserStatus.ACTIVE, email: "admin@test.local", fullName: "Ada Admin" });
    const { getDataSource } = await import("@/lib/database/database");
    await (await getDataSource()).query(
      `INSERT INTO audit_logs (action, actor_id, entity_type, entity_id, details) VALUES ('ROLE_CHANGED', $1, 'user', $2, '{"from":"MEMBER","to":"LIBRARIAN"}'), ('POLICY_CHANGED', $1, 'policy', 1, '{}')`,
      [admin.id, librarian.id],
    );

    const forLibrarian = (await dashboardService.staff(UserRole.LIBRARIAN)).recentActivity;
    expect(forLibrarian.map((a) => a.action)).toEqual(["LOAN_RETURNED", "LOAN_ISSUED"]);
    expect(forLibrarian[0]).toMatchObject({
      actor: { id: librarian.id },
      book: { id: dune.id, title: "Dune" },
      member: { id: alice.id, fullName: "Alice" },
    });

    const forAdmin = (await dashboardService.staff(UserRole.ADMIN)).recentActivity;
    expect(forAdmin.map((a) => a.action)).toEqual(["POLICY_CHANGED", "ROLE_CHANGED", "LOAN_RETURNED", "LOAN_ISSUED"]);
    expect(forAdmin[0]).toMatchObject({ actor: { fullName: "Ada Admin" }, book: null, member: null });
    expect(forAdmin[1]).toMatchObject({ member: { id: librarian.id }, book: null });
  });

  it("limits recent activity to 8 entries", async () => {
    const books = await Promise.all(Array.from({ length: 10 }, (_, i) => createBook({ title: `B${i}` })));
    for (const book of books) await issue(alice.id, book.id);
    expect((await dashboardService.staff(UserRole.LIBRARIAN)).recentActivity).toHaveLength(8);
  });

  it("adds the library summary for admins only (archived titles excluded)", async () => {
    const [a, b] = [await createBook({ title: "A", copies: 3 }), await createBook({ title: "B", copies: 2 })];
    const gone = await createBook({ title: "Gone", copies: 5 });
    await booksService.archive(gone.id);
    await issue(alice.id, a.id);
    await createMember({ email: "sus@test.local", status: UserStatus.SUSPENDED });
    await insertUser({ email: "boss@test.local", role: UserRole.ADMIN });
    await insertUser({ email: "old-lib@test.local", role: UserRole.LIBRARIAN, status: UserStatus.SUSPENDED });
    expect(b.id).toBeGreaterThan(0);
    const admin = await dashboardService.staff(UserRole.ADMIN);
    expect(admin.library).toEqual({
      titles: 2,
      copiesTotal: 5,
      copiesAvailable: 4,
      activeMembers: 2,
      activeLibrarians: 1,
      activeAdmins: 1,
    });
    expect(await dashboardService.staff(UserRole.LIBRARIAN)).not.toHaveProperty("library");
  });
});

describe("dashboardService.member", () => {
  it("is empty for a member with no activity", async () => {
    expect(await dashboardService.member(alice.id)).toEqual({
      currentLoans: [],
      reservations: [],
      unpaidFinesTotal: "0.00",
      unreadNotifications: 0,
    });
  });

  it("returns only the caller's open loans (soonest due first), open reservations (READY first), unpaid fines and unread notifications", async () => {
    const [late, soon, other, popular] = [
      await createBook({ title: "Late" }),
      await createBook({ title: "Soon" }),
      await createBook({ title: "Bobs" }),
      await createBook({ title: "Popular" }),
    ];
    setNow("2026-01-01T09:00:00Z");
    const lateLoan = await issue(alice.id, late.id); // due 01-15
    const fined = await issue(alice.id, other.id); // due 01-15, returned late below
    const popularLoan = await issue(alice.id, popular.id);
    setNow("2026-01-10T09:00:00Z");
    const soonLoan = await issue(alice.id, soon.id); // due 01-24
    await reservationsService.create(asMember(bob), { bookId: popular.id }); // Bob waits for Alice's book
    setNow("2026-01-20T09:00:00Z");
    await loansService.returnLoan(fined.id, librarian.id); // 5 days late at 1.00 -> 5.00 unpaid (the popular loan below is also late)
    await loansService.returnLoan(popularLoan.id, librarian.id); // held for Bob, not Alice's data
    await issue(bob.id, other.id);

    const dashboard = await dashboardService.member(alice.id);
    expect(dashboard.currentLoans.map((l) => l.id)).toEqual([lateLoan.id, soonLoan.id]);
    expect(dashboard.currentLoans.every((l) => l.member.id === alice.id)).toBe(true);
    expect(dashboard.currentLoans[0]).toMatchObject({ isOverdue: true });
    expect(dashboard.currentLoans[1]).toMatchObject({ isOverdue: false });
    expect(dashboard.reservations).toEqual([]);
    expect(dashboard.unpaidFinesTotal).toBe("10.00"); // two loans returned 5 days late at 1.00
    expect(dashboard.unreadNotifications).toBe(6); // 4 issued + 2 fines
    expect((await dashboardService.member(bob.id)).unreadNotifications).toBe(2); // 1 issued + 1 reservation ready

    const bobs = await dashboardService.member(bob.id);
    expect(bobs.unpaidFinesTotal).toBe("0.00");
    expect(bobs.currentLoans.map((l) => l.book.title)).toEqual(["Bobs"]);
    expect(bobs.reservations).toMatchObject([{ status: "READY", book: { title: "Popular" }, member: { id: bob.id } }]);
  });

  it("orders READY holds before waiting reservations and gives a queue position to waiting ones", async () => {
    const [held, waiting] = [await createBook({ title: "Held" }), await createBook({ title: "Waiting" })];
    const first = await issue(alice.id, held.id);
    const second = await issue(alice.id, waiting.id);
    await reservationsService.create(asMember(bob), { bookId: waiting.id }); // reserved first, still waiting
    await reservationsService.create(asMember(bob), { bookId: held.id });
    await loansService.returnLoan(first.id, librarian.id); // "Held" becomes READY for Bob
    const dashboard = await dashboardService.member(bob.id);
    expect(dashboard.reservations.map((r) => [r.book.title, r.status])).toEqual([
      ["Held", "READY"],
      ["Waiting", "PENDING"],
    ]);
    expect(dashboard.reservations[0]?.expiresAt).not.toBeNull();
    expect(dashboard.reservations[1]).toMatchObject({ queuePosition: 1, expiresAt: null });
    expect(second.id).toBeGreaterThan(0);
  });
});
