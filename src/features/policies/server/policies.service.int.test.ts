import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuditLog } from "@/features/audit-log/server/audit-log.entity";
import { loansService } from "@/features/loans/server/loans.service";
import type { User } from "@/features/users/server/user.entity";
import { repo } from "@/lib/database/database";
import { createBook, createLibrarian, createMember, seedPolicy } from "../../../../test/circulation";
import { resetDatabase } from "../../../../test/db";
import { updatePolicySchema } from "../policies.schemas";
import { PolicySettings } from "./policy-settings.entity";
import { policiesService } from "./policies.service";

vi.mock("@/lib/email/mailer", () => ({ sendEmail: vi.fn(async () => true) }));

let admin: User;
let librarian: User;
let alice: User;

beforeEach(async () => {
  vi.useRealTimers();
  await resetDatabase();
  await seedPolicy({ loanPeriodDays: 14, maxActiveLoans: 5, maxRenewals: 2, dailyFineRate: "2.00", fineCap: "100.00", reservationHoldDays: 3 });
  admin = await createLibrarian({ email: "admin@test.local", role: "ADMIN", fullName: "Ada Admin" });
  librarian = await createLibrarian({ email: "lib@test.local" });
  alice = await createMember({ email: "alice@test.local", fullName: "Alice" });
});
afterEach(() => vi.useRealTimers());

const body = (over: Record<string, unknown> = {}) =>
  updatePolicySchema.parse({
    loanPeriodDays: 14,
    maxActiveLoans: 5,
    maxRenewals: 2,
    reservationHoldDays: 3,
    dailyFineRate: "2.00",
    fineCap: "100.00",
    ...over,
  });
const auditRows = async () => (await repo(AuditLog)).find({ where: { action: "POLICY_CHANGED" } });

describe("policiesService.getDto", () => {
  it("returns the six values, money as 2-decimal strings, and no updater before the first change", async () => {
    expect(await policiesService.getDto()).toMatchObject({
      loanPeriodDays: 14,
      maxActiveLoans: 5,
      maxRenewals: 2,
      reservationHoldDays: 3,
      dailyFineRate: "2.00",
      fineCap: "100.00",
      updatedBy: null,
    });
  });
});

describe("policiesService.update", () => {
  it("saves the values, records who changed them and writes one POLICY_CHANGED audit row with before and after", async () => {
    const dto = await policiesService.update(admin.id, body({ loanPeriodDays: 21, dailyFineRate: "2.5", fineCap: "50" }));
    expect(dto).toMatchObject({
      loanPeriodDays: 21,
      maxActiveLoans: 5,
      dailyFineRate: "2.50",
      fineCap: "50.00",
      updatedBy: { id: admin.id, fullName: "Ada Admin" },
    });
    expect(await policiesService.getDto()).toMatchObject({ loanPeriodDays: 21, dailyFineRate: "2.50", fineCap: "50.00" });

    const rows = await auditRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ actorId: admin.id, entityType: "policy", entityId: 1 });
    expect(rows[0]?.details).toEqual({
      before: { loanPeriodDays: 14, maxActiveLoans: 5, maxRenewals: 2, reservationHoldDays: 3, dailyFineRate: "2.00", fineCap: "100.00" },
      after: { loanPeriodDays: 21, maxActiveLoans: 5, maxRenewals: 2, reservationHoldDays: 3, dailyFineRate: "2.50", fineCap: "50.00" },
    });
  });

  it("is a no-op when nothing changed: no audit row, updater and timestamp untouched", async () => {
    const before = await (await repo(PolicySettings)).findOneByOrFail({ id: 1 });
    const dto = await policiesService.update(admin.id, body({ dailyFineRate: "2", fineCap: "100.0" }));
    expect(dto.updatedBy).toBeNull();
    expect(await auditRows()).toHaveLength(0);
    const after = await (await repo(PolicySettings)).findOneByOrFail({ id: 1 });
    expect(after.updatedAt.getTime()).toBe(before.updatedAt.getTime());
    expect(after.updatedById).toBeNull();
  });

  it("records each change separately", async () => {
    await policiesService.update(admin.id, body({ maxRenewals: 3 }));
    await policiesService.update(admin.id, body({ maxRenewals: 3 }));
    await policiesService.update(admin.id, body({ maxRenewals: 0 }));
    const rows = await auditRows();
    expect(rows).toHaveLength(2);
    expect(rows[1]?.details).toMatchObject({ before: { maxRenewals: 3 }, after: { maxRenewals: 0 } });
  });

  it("applies the new loan period to later loans only; existing due dates do not move (D-26)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-01T09:00:00Z"));
    const [first, second] = [await createBook({ title: "One" }), await createBook({ title: "Two" })];
    const early = await loansService.issue(librarian.id, { memberId: alice.id, bookId: first.id });
    expect(early.dueDate).toBe("2026-03-15");

    await policiesService.update(admin.id, body({ loanPeriodDays: 30 }));
    const late = await loansService.issue(librarian.id, { memberId: alice.id, bookId: second.id });
    expect(late.dueDate).toBe("2026-03-31");
    expect((await loansService.getById(early.id, { id: librarian.id, role: "LIBRARIAN" })).dueDate).toBe("2026-03-15");
  });

  it("keeps the database fine-cap check as a safety net (the schema already rejects it earlier)", async () => {
    await expect(policiesService.update(admin.id, { ...body(), dailyFineRate: "5.00", fineCap: "1.00" })).rejects.toThrow();
    expect(await auditRows()).toHaveLength(0);
    expect(await policiesService.getDto()).toMatchObject({ dailyFineRate: "2.00", fineCap: "100.00" });
  });
});
