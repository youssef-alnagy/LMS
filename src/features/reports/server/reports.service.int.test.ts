import { beforeEach, describe, expect, it, vi } from "vitest";
import { FineStatus, LoanStatus } from "@/enums";
import { Fine } from "@/features/fines/server/fine.entity";
import { Loan } from "@/features/loans/server/loan.entity";
import type { User } from "@/features/users/server/user.entity";
import { getDataSource, repo } from "@/lib/database/database";
import { createBook, createLibrarian, createMember, seedPolicy } from "../../../../test/circulation";
import { resetDatabase } from "../../../../test/db";
import { insertUser } from "../../../../test/people";
import { mostBorrowedQuery } from "../reports.schemas";
import { reportsService } from "./reports.service";

vi.mock("@/lib/email/mailer", () => ({ sendEmail: vi.fn(async () => true) }));

let librarian: User;
let alice: User;
let bob: User;

beforeEach(async () => {
  vi.useRealTimers();
  await resetDatabase();
  await seedPolicy();
  librarian = await createLibrarian({ email: "lib@test.local" });
  alice = await createMember({ email: "alice@test.local", fullName: "Alice Reader" });
  bob = await createMember({ email: "bob@test.local", fullName: "Bob Borrower" });
});

type BookRef = Awaited<ReturnType<typeof createBook>>;

async function insertLoan(
  book: BookRef,
  member: User,
  over: { issueDate: string; dueDate?: string; status?: LoanStatus; returnDate?: string | null },
): Promise<Loan> {
  const loans = await repo(Loan);
  return loans.save(
    loans.create({
      bookId: book.id,
      memberId: member.id,
      issuedById: librarian.id,
      issueDate: over.issueDate,
      dueDate: over.dueDate ?? "2099-01-01",
      returnDate: over.returnDate ?? null,
      status: over.status ?? LoanStatus.ACTIVE,
    }),
  );
}

async function insertFine(loan: Loan, member: User, over: { amount?: string; status?: FineStatus; paidAt?: string | null }) {
  const fines = await repo(Fine);
  const status = over.status ?? FineStatus.PAID;
  return fines.save(
    fines.create({
      loanId: loan.id,
      memberId: member.id,
      amount: over.amount ?? "1.00",
      reason: "late",
      status,
      paidAt: over.paidAt === undefined ? (status === FineStatus.PAID ? new Date() : null) : over.paidAt ? new Date(over.paidAt) : null,
    }),
  );
}

async function setCreatedAt(user: User, iso: string) {
  await (await getDataSource()).query(`UPDATE users SET created_at = $1 WHERE id = $2`, [iso, user.id]);
}

describe("library timezone (Africa/Cairo is UTC+2 in winter, UTC+3 in summer)", () => {
  it("fines-collected: paid_at boundaries are inclusive calendar days in local time", async () => {
    const book = await createBook({ title: "Dune", copies: 8 });
    const instants = {
      beforeFrom: "2025-12-31T21:30:00Z", // 23:30 local on the day before `from`: out
      atFrom: "2025-12-31T22:10:00Z", // 00:10 local on `from`: in (a UTC-day check would drop it)
      atTo: "2026-01-31T21:30:00Z", // 23:30 local on `to`: in
      afterTo: "2026-01-31T22:10:00Z", // 00:10 local the day after `to`: out (a UTC-day check would keep it)
    };
    const fineFor: Record<string, number> = {};
    for (const [name, paidAt] of Object.entries(instants)) {
      const loan = await insertLoan(book, alice, { issueDate: "2025-12-01", status: LoanStatus.RETURNED, returnDate: "2025-12-20" });
      fineFor[name] = (await insertFine(loan, alice, { paidAt, amount: "2.50" })).id;
    }

    const report = await reportsService.finesCollected({ from: "2026-01-01", to: "2026-01-31" });
    expect(report.rows.map((row) => row.id)).toEqual([fineFor.atFrom, fineFor.atTo]);
    expect(report.total).toBe("5.00");
    expect(report).toMatchObject({ from: "2026-01-01", to: "2026-01-31" });
  });

  it("fines-collected: uses the summer offset (UTC+3) too", async () => {
    const book = await createBook({ title: "Dune", copies: 8 });
    const inside = await insertLoan(book, alice, { issueDate: "2026-06-01", status: LoanStatus.RETURNED, returnDate: "2026-06-20" });
    const outside = await insertLoan(book, alice, { issueDate: "2026-06-02", status: LoanStatus.RETURNED, returnDate: "2026-06-20" });
    const fineIn = await insertFine(inside, alice, { paidAt: "2026-07-31T20:30:00Z" }); // 23:30 local on 31 Jul
    await insertFine(outside, alice, { paidAt: "2026-07-31T21:10:00Z" }); // 00:10 local on 1 Aug
    const report = await reportsService.finesCollected({ from: "2026-07-31", to: "2026-07-31" });
    expect(report.rows.map((row) => row.id)).toEqual([fineIn.id]);
  });

  it("new-members: created_at boundaries are local calendar days", async () => {
    const early = await createMember({ email: "early@test.local" });
    const first = await createMember({ email: "first@test.local" });
    const last = await createMember({ email: "last@test.local" });
    const late = await createMember({ email: "late@test.local" });
    await setCreatedAt(early, "2025-12-31T21:30:00Z");
    await setCreatedAt(first, "2025-12-31T22:10:00Z");
    await setCreatedAt(last, "2026-01-31T21:30:00Z");
    await setCreatedAt(late, "2026-01-31T22:10:00Z");
    await setCreatedAt(alice, "2020-01-01T00:00:00Z");
    await setCreatedAt(bob, "2020-01-01T00:00:00Z");

    const report = await reportsService.newMembers({ from: "2026-01-01", to: "2026-01-31" });
    expect(report.rows.map((row) => row.email)).toEqual(["first@test.local", "last@test.local"]);
    expect(report.count).toBe(2);
  });
});

describe("most-borrowed", () => {
  it("counts loans issued in range per book, orders by count then title, and applies the limit", async () => {
    const dune = await createBook({ title: "Dune", copies: 5 });
    const emma = await createBook({ title: "Emma", copies: 5 });
    const alpha = await createBook({ title: "Alpha", copies: 5 });
    const zebra = await createBook({ title: "Zebra", copies: 5 });
    for (let i = 0; i < 3; i++) await insertLoan(dune, alice, { issueDate: "2026-03-05", status: LoanStatus.RETURNED, returnDate: "2026-03-06" });
    // Tie at 2: Alpha sorts before Emma.
    for (let i = 0; i < 2; i++) await insertLoan(emma, bob, { issueDate: "2026-03-10" });
    for (let i = 0; i < 2; i++) await insertLoan(alpha, bob, { issueDate: "2026-03-31" });
    await insertLoan(zebra, alice, { issueDate: "2026-03-01" });
    // Outside the range (returned or not): ignored.
    await insertLoan(zebra, alice, { issueDate: "2026-02-28", status: LoanStatus.RETURNED, returnDate: "2026-03-02" });
    await insertLoan(zebra, alice, { issueDate: "2026-04-01" });

    const all = await reportsService.mostBorrowed({ from: "2026-03-01", to: "2026-03-31" });
    expect(all.rows.map((row) => [row.title, row.loanCount])).toEqual([
      ["Dune", 3],
      ["Alpha", 2],
      ["Emma", 2],
      ["Zebra", 1],
    ]);
    expect(all.rows[0]).toMatchObject({ bookId: dune.id, isbn: dune.isbn });

    const top = await reportsService.mostBorrowed({ from: "2026-03-01", to: "2026-03-31" }, 2);
    expect(top.rows.map((row) => row.title)).toEqual(["Dune", "Alpha"]);
  });

  it("defaults the limit to 10 and the query schema caps it at 100", async () => {
    expect(mostBorrowedQuery.parse({ from: "2026-01-01", to: "2026-01-02" }).limit).toBe(10);
    expect(mostBorrowedQuery.safeParse({ from: "2026-01-01", to: "2026-01-02", limit: "101" }).success).toBe(false);
    for (let i = 0; i < 12; i++) {
      await insertLoan(await createBook({ title: `Book ${i}` }), alice, { issueDate: "2026-03-05" });
    }
    const report = await reportsService.mostBorrowed({ from: "2026-03-01", to: "2026-03-31" });
    expect(report.rows).toHaveLength(10);
  });
});

describe("loans", () => {
  it("lists only ACTIVE/OVERDUE loans issued in range, split into active and overdue", async () => {
    const book = await createBook({ title: "Dune", copies: 9 });
    const okActive = await insertLoan(book, alice, { issueDate: "2099-03-05", dueDate: "2099-03-19" });
    // ACTIVE but already past its due date: shown as overdue (same notion as the loans list).
    const lateActive = await insertLoan(book, alice, { issueDate: "2099-03-06", dueDate: "2000-01-01" });
    const flagged = await insertLoan(book, bob, { issueDate: "2099-03-07", dueDate: "2099-03-21", status: LoanStatus.OVERDUE });
    await insertLoan(book, bob, { issueDate: "2099-03-08", status: LoanStatus.RETURNED, returnDate: "2099-03-09" });
    await insertLoan(book, bob, { issueDate: "2099-02-28" });
    await insertLoan(book, bob, { issueDate: "2099-04-01" });

    const report = await reportsService.loans({ from: "2099-03-01", to: "2099-03-31" });
    expect(report.active.map((loan) => loan.id)).toEqual([okActive.id]);
    expect(report.overdue.map((loan) => loan.id)).toEqual([lateActive.id, flagged.id]);
    expect(report.totals).toEqual({ active: 1, overdue: 2 });
    expect(report.overdue.every((loan) => loan.isOverdue)).toBe(true);
    expect(report.active[0]).toMatchObject({ book: { title: "Dune" }, member: { fullName: "Alice Reader" } });
  });
});

describe("fines-collected", () => {
  it("sums PAID fines in range exactly and excludes UNPAID and WAIVED fines", async () => {
    const book = await createBook({ title: "Dune", copies: 9 });
    const loan = async () => insertLoan(book, alice, { issueDate: "2026-03-01", status: LoanStatus.RETURNED, returnDate: "2026-03-20" });
    await insertFine(await loan(), alice, { amount: "0.10", paidAt: "2026-03-10T10:00:00Z" });
    await insertFine(await loan(), alice, { amount: "0.20", paidAt: "2026-03-11T10:00:00Z" });
    await insertFine(await loan(), bob, { amount: "7.00", status: FineStatus.UNPAID, paidAt: null });
    await insertFine(await loan(), bob, { amount: "9.00", status: FineStatus.WAIVED, paidAt: null });

    const report = await reportsService.finesCollected({ from: "2026-03-01", to: "2026-03-31" });
    expect(report.rows).toHaveLength(2);
    expect(report.rows.every((row) => row.status === "PAID")).toBe(true);
    expect(report.total).toBe("0.30"); // 0.1 + 0.2 would be 0.30000000000000004 as floats
    expect(report.rows[0]).toMatchObject({ book: { title: "Dune" }, member: { fullName: "Alice Reader" } });

    const empty = await reportsService.finesCollected({ from: "2026-05-01", to: "2026-05-31" });
    expect(empty).toMatchObject({ rows: [], total: "0.00" });
  });
});

describe("new-members", () => {
  it("counts only MEMBER accounts", async () => {
    const staff = await insertUser({ role: "ADMIN", email: "boss@test.local" });
    await setCreatedAt(staff, "2026-03-10T10:00:00Z");
    await setCreatedAt(alice, "2026-03-10T10:00:00Z");
    await setCreatedAt(bob, "2026-04-10T10:00:00Z");
    await setCreatedAt(librarian, "2026-03-10T10:00:00Z");
    const report = await reportsService.newMembers({ from: "2026-03-01", to: "2026-03-31" });
    expect(report.rows.map((row) => row.email)).toEqual(["alice@test.local"]);
    expect(report.count).toBe(1);
    expect(report.rows[0]).not.toHaveProperty("passwordHash");
  });
});

describe("generate", () => {
  it("dispatches by type and tags the result", async () => {
    const range = { from: "2026-01-01", to: "2026-01-31" };
    expect((await reportsService.generate("loans", range)).type).toBe("loans");
    expect((await reportsService.generate("new-members", range)).type).toBe("new-members");
  });
});
