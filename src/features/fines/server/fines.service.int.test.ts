import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuditLog } from "@/features/audit-log/server/audit-log.entity";
import { loansService } from "@/features/loans/server/loans.service";
import { membersService } from "@/features/members/server/members.service";
import { loadMemberCounts } from "@/features/members/server/member-hooks";
import type { User } from "@/features/users/server/user.entity";
import { repo } from "@/lib/database/database";
import { AppError } from "@/lib/http/errors";
import { createBook, createLibrarian, createMember, seedPolicy } from "../../../../test/circulation";
import { resetDatabase } from "../../../../test/db";
import { listFinesQuery, myFinesQuery } from "../fines.schemas";
import { Fine } from "./fine.entity";
import { finesService } from "./fines.service";

vi.mock("@/lib/email/mailer", () => ({ sendEmail: vi.fn(async () => true) }));

let librarian: User;
let admin: User;
let alice: User;
let bob: User;

beforeEach(async () => {
  vi.useRealTimers();
  await resetDatabase();
  await seedPolicy({ dailyFineRate: "0.35", fineCap: "100.00" });
  librarian = await createLibrarian({ email: "lib@test.local" });
  admin = await createLibrarian({ email: "admin@test.local", role: "ADMIN" });
  alice = await createMember({ email: "alice@test.local", fullName: "Alice Reader" });
  bob = await createMember({ email: "bob@test.local", fullName: "Bob Borrower" });
});
afterEach(() => vi.useRealTimers());

function setToday(isoInstant: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(isoInstant));
}

/**
 * Issues one loan per `(member, title, issueDay)` on 2026-03-<issueDay> (due 14 days later) and
 * returns them all on 2026-03-17, so each fine is `max(0, 17 − due)` days × 0.35. Loans are issued
 * first because an unpaid fine blocks further issuing (BR-07).
 */
async function lateFines(specs: { member: User; title: string; issueDay: number }[]) {
  const loanIds: number[] = [];
  for (const spec of specs) {
    setToday(`2026-03-${String(spec.issueDay).padStart(2, "0")}T09:00:00Z`);
    const book = await createBook({ title: spec.title });
    loanIds.push((await loansService.issue(librarian.id, { memberId: spec.member.id, bookId: book.id })).id);
  }
  setToday("2026-03-17T09:00:00Z");
  const fines = [];
  for (const id of loanIds) {
    const { fine } = await loansService.returnLoan(id, librarian.id);
    fines.push(fine!);
  }
  return fines;
}

async function expectError(promise: Promise<unknown>, statusCode: number, code: string) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(AppError);
  expect(error).toMatchObject({ statusCode, code });
}

describe("pay", () => {
  it("marks the fine PAID with paidAt and the collecting staff member, and re-enables borrowing", async () => {
    const [fine] = await lateFines([{ member: alice, title: "Dune", issueDay: 1 }]);
    expect(fine).toMatchObject({ status: "UNPAID", amount: "0.70" });

    setToday("2026-03-18T10:00:00Z");
    const paid = await finesService.pay(fine!.id, librarian.id);
    expect(paid).toMatchObject({ id: fine!.id, status: "PAID", amount: "0.70", member: { id: alice.id }, book: { title: "Dune" } });
    expect(paid.paidAt).toBe("2026-03-18T10:00:00.000Z");

    const row = await (await repo(Fine)).findOneByOrFail({ id: fine!.id });
    expect(row).toMatchObject({ status: "PAID", collectedById: librarian.id, waivedAt: null });
    expect(await finesService.unpaidTotal((await repo(Fine)).manager, alice.id)).toBe("0.00");

    const another = await createBook({ title: "Next" });
    await expect(loansService.issue(librarian.id, { memberId: alice.id, bookId: another.id })).resolves.toMatchObject({
      status: "ACTIVE",
    });
  });

  it("refuses a second payment, a waiver after payment, and a missing fine", async () => {
    const [fine] = await lateFines([{ member: alice, title: "Dune", issueDay: 1 }]);
    await finesService.pay(fine!.id, librarian.id);
    await expectError(finesService.pay(fine!.id, librarian.id), 409, "FINE_NOT_UNPAID");
    await expectError(finesService.waive(fine!.id, admin.id, "Too late"), 409, "FINE_NOT_UNPAID");
    await expectError(finesService.pay(9999, librarian.id), 404, "FINE_NOT_FOUND");
    expect(await (await repo(AuditLog)).count({ where: { action: "FINE_WAIVED" } })).toBe(0);
  });

  it("of two concurrent payments exactly one wins", async () => {
    const [fine] = await lateFines([{ member: alice, title: "Dune", issueDay: 1 }]);
    const results = await Promise.allSettled([finesService.pay(fine!.id, librarian.id), finesService.pay(fine!.id, admin.id)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const lost = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(lost.reason).toMatchObject({ statusCode: 409, code: "FINE_NOT_UNPAID" });
  });
});

describe("waive", () => {
  it("marks WAIVED with who, when and why, and writes exactly one FINE_WAIVED audit row", async () => {
    const [fine] = await lateFines([{ member: alice, title: "Dune", issueDay: 1 }]);
    setToday("2026-03-18T10:00:00Z");
    const waived = await finesService.waive(fine!.id, admin.id, "Library error");
    expect(waived).toMatchObject({ status: "WAIVED", waiverReason: "Library error", paidAt: null });
    expect(waived.waivedAt).toBe("2026-03-18T10:00:00.000Z");

    const row = await (await repo(Fine)).findOneByOrFail({ id: fine!.id });
    expect(row).toMatchObject({ status: "WAIVED", waivedById: admin.id, collectedById: null });

    const audit = await (await repo(AuditLog)).find({ where: { action: "FINE_WAIVED" } });
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      actorId: admin.id,
      entityType: "fine",
      entityId: fine!.id,
      details: { reason: "Library error", amount: "0.70" },
    });
    expect(await finesService.unpaidTotal((await repo(Fine)).manager, alice.id)).toBe("0.00");
  });

  it("refuses a waived fine twice (409, still one audit row) and a paid-after-waive attempt", async () => {
    const [fine] = await lateFines([{ member: alice, title: "Dune", issueDay: 1 }]);
    await finesService.waive(fine!.id, admin.id, "Library error");
    await expectError(finesService.waive(fine!.id, admin.id, "Again"), 409, "FINE_NOT_UNPAID");
    await expectError(finesService.pay(fine!.id, librarian.id), 409, "FINE_NOT_UNPAID");
    expect(await (await repo(AuditLog)).count({ where: { action: "FINE_WAIVED" } })).toBe(1);
    await expectError(finesService.waive(9999, admin.id, "Missing"), 404, "FINE_NOT_FOUND");
  });
});

describe("lists and unpaid total", () => {
  it("sums UNPAID fines exactly in decimals (0.35 + 0.70 = 1.05) across every page", async () => {
    // Alice: due 03-15 (2 days late = 0.70) and due 03-16 (1 day late = 0.35). Bob: one fine of 0.35.
    await lateFines([
      { member: alice, title: "First", issueDay: 1 },
      { member: alice, title: "Second", issueDay: 2 },
      { member: bob, title: "Third", issueDay: 2 },
    ]);
    const page1 = await finesService.listMine(alice.id, myFinesQuery.parse({ limit: 1 }));
    expect(page1).toMatchObject({ total: 2, totalPages: 2, limit: 1, unpaidTotal: "1.05" });
    expect(page1.data).toHaveLength(1);
    expect((await loadMemberCounts([alice.id, bob.id])).get(alice.id)).toMatchObject({ unpaidFinesTotal: "1.05" });
    expect((await loadMemberCounts([bob.id])).get(bob.id)).toMatchObject({ unpaidFinesTotal: "0.35" });

    const second = page1.data[0]!;
    await finesService.pay(second.id, librarian.id);
    const after = await finesService.listMine(alice.id, myFinesQuery.parse({ status: "UNPAID" }));
    expect(after.total).toBe(1);
    expect(after.unpaidTotal).toBe(second.amount === "0.35" ? "0.70" : "0.35");
    const none = await finesService.listMine(987654, myFinesQuery.parse({}));
    expect(none).toMatchObject({ total: 0, data: [], unpaidTotal: "0.00" });
  });

  it("staff list: newest first, filters and search over member, book title and loan number", async () => {
    const fines = await lateFines([
      { member: alice, title: "Dune", issueDay: 1 },
      { member: bob, title: "Emma", issueDay: 2 },
    ]);
    const [first, second] = fines;
    await finesService.pay(first!.id, librarian.id);

    const all = await finesService.list(listFinesQuery.parse({}));
    expect(all.total).toBe(2);
    expect(all.data.map((f) => f.id)).toEqual([second!.id, first!.id]); // newest (highest id) first

    expect((await finesService.list(listFinesQuery.parse({ status: "UNPAID" }))).data.map((f) => f.id)).toEqual([second!.id]);
    expect((await finesService.list(listFinesQuery.parse({ status: "PAID" }))).data.map((f) => f.id)).toEqual([first!.id]);
    expect((await finesService.list(listFinesQuery.parse({ memberId: String(bob.id) }))).data.map((f) => f.id)).toEqual([second!.id]);
    expect((await finesService.list(listFinesQuery.parse({ search: "reader" }))).data.map((f) => f.id)).toEqual([first!.id]);
    expect((await finesService.list(listFinesQuery.parse({ search: "emma" }))).data.map((f) => f.id)).toEqual([second!.id]);
    expect((await finesService.list(listFinesQuery.parse({ search: String(first!.loanId) }))).data.map((f) => f.id)).toContain(first!.id);
    expect((await finesService.list(listFinesQuery.parse({ search: "nobody" }))).total).toBe(0);
    expect((await finesService.list(listFinesQuery.parse({ limit: 1, page: 2 }))).data.map((f) => f.id)).toEqual([first!.id]);
    expect((await finesService.list(listFinesQuery.parse({ sortBy: "amount", sortOrder: "ASC" }))).data[0]?.id).toBe(second!.id);
  });

  it("member profile fines are scoped to that member and 404 for non-members", async () => {
    await lateFines([
      { member: alice, title: "Dune", issueDay: 1 },
      { member: bob, title: "Emma", issueDay: 2 },
    ]);
    const mine = await finesService.listForMember(alice.id, myFinesQuery.parse({}));
    expect(mine.data.every((f) => f.member.id === alice.id)).toBe(true);
    expect(mine.total).toBe(1);
    await expect(membersService.assertMemberExists(librarian.id)).rejects.toMatchObject({ statusCode: 404, code: "MEMBER_NOT_FOUND" });
  });
});
