import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole } from "@/enums";
import { loansService } from "@/features/loans/server/loans.service";
import { Notification } from "@/features/notifications/server/notification.entity";
import { reservationsService } from "@/features/reservations/server/reservations.service";
import type { User } from "@/features/users/server/user.entity";
import { getDataSource, repo } from "@/lib/database/database";
import { createBook, createLibrarian, createMember, expectInvariant, seedPolicy } from "../../../test/circulation";
import { resetDatabase } from "../../../test/db";
import { MAINTENANCE_LOCK, runMaintenance, type MaintenanceJobs } from "./run-maintenance";
import { maintenanceTick } from "./scheduler";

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

function setNow(isoInstant: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(isoInstant));
}

const noJobs: MaintenanceJobs = {
  markOverdueLoans: async () => ({ marked: 0, notified: 0 }),
  sendDueReminders: async () => 0,
  expireReservationHolds: async () => 0,
};

/** Overdue loan (alice), due-soon loan (bob) and an expired hold on a third book. */
async function scenario() {
  setNow("2026-03-01T09:00:00Z");
  const overdueBook = await createBook({ title: "Overdue" });
  await loansService.issue(librarian.id, { memberId: alice.id, bookId: overdueBook.id });
  setNow("2026-03-10T09:00:00Z");
  const soonBook = await createBook({ title: "Soon" });
  await loansService.issue(librarian.id, { memberId: bob.id, bookId: soonBook.id }); // due 03-24
  setNow("2026-03-14T09:00:00Z");
  const heldBook = await createBook({ title: "Held" });
  const holder = await createMember({ email: "holder@test.local" });
  const holderLoan = await loansService.issue(librarian.id, { memberId: holder.id, bookId: heldBook.id });
  const carol = await createMember({ email: "carol@test.local" });
  await reservationsService.create({ id: carol.id, role: UserRole.MEMBER }, { bookId: heldBook.id });
  await loansService.returnLoan(holderLoan.id, librarian.id); // READY until 03-17 09:00
  return { heldBook };
}

describe("runMaintenance", () => {
  it("runs the three jobs, returns counts, and a second run is a no-op", async () => {
    const { heldBook } = await scenario();
    setNow("2026-03-23T09:00:00Z"); // alice 8 days overdue, bob due 03-24 (within 2 days), hold expired
    const first = await runMaintenance();
    expect(first).toMatchObject({ ran: true, overdueMarked: 1, overdueNotified: 1, dueRemindersSent: 1, holdsExpired: 1 });
    expect(new Date(first.finishedAt).getTime()).toBeGreaterThanOrEqual(new Date(first.startedAt).getTime());
    await expectInvariant(heldBook.id);

    const second = await runMaintenance();
    expect(second).toMatchObject({ ran: true, overdueMarked: 0, overdueNotified: 0, dueRemindersSent: 0, holdsExpired: 0 });
    const notes = await (await repo(Notification)).find({ where: [{ type: "LOAN_OVERDUE" }, { type: "LOAN_DUE_SOON" }] });
    expect(notes.map((n) => n.type).sort()).toEqual(["LOAN_DUE_SOON", "LOAN_OVERDUE"]);
  });

  it("skips (ran: false, zero counts) while another connection holds the advisory lock, then runs once released", async () => {
    const dataSource = await getDataSource();
    const other = dataSource.createQueryRunner();
    await other.connect();
    try {
      await other.query("SELECT pg_advisory_lock($1, $2)", [...MAINTENANCE_LOCK]);
      const skipped = await runMaintenance();
      expect(skipped).toMatchObject({ ran: false, overdueMarked: 0, overdueNotified: 0, dueRemindersSent: 0, holdsExpired: 0 });
    } finally {
      await other.query("SELECT pg_advisory_unlock($1, $2)", [...MAINTENANCE_LOCK]);
      await other.release();
    }
    expect((await runMaintenance()).ran).toBe(true);
  });

  it("two concurrent runs: one executes, the other returns ran: false", async () => {
    let release!: () => void;
    let started!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const running = new Promise<void>((resolve) => (started = resolve));
    const slow: MaintenanceJobs = {
      ...noJobs,
      markOverdueLoans: async () => {
        started();
        await gate;
        return { marked: 3, notified: 3 };
      },
    };
    const first = runMaintenance(slow);
    await running;
    const second = await runMaintenance(noJobs);
    expect(second.ran).toBe(false);
    release();
    expect(await first).toMatchObject({ ran: true, overdueMarked: 3 });
    expect((await runMaintenance(noJobs)).ran).toBe(true); // the lock was released
  });

  it("releases the lock when a job fails, still runs the other jobs, and rethrows", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const reminders = vi.fn(async () => 2);
    await expect(
      runMaintenance({
        ...noJobs,
        markOverdueLoans: async () => {
          throw new Error("boom");
        },
        sendDueReminders: reminders,
      }),
    ).rejects.toThrow("boom");
    expect(reminders).toHaveBeenCalledTimes(1);
    expect((await runMaintenance(noJobs)).ran).toBe(true);
    errors.mockRestore();
  });

  it("an email failure during a run keeps the status change and the notification", async () => {
    sendEmail.mockResolvedValue(false);
    await scenario();
    setNow("2026-03-23T09:00:00Z");
    const result = await runMaintenance();
    expect(result).toMatchObject({ ran: true, overdueMarked: 1, dueRemindersSent: 1, holdsExpired: 1 });
    const loan = await (await getDataSource()).query(`SELECT status FROM loans WHERE member_id = $1`, [alice.id]);
    expect(loan[0].status).toBe("OVERDUE");
    expect((await (await repo(Notification)).find({ where: { type: "LOAN_OVERDUE" } }))[0]?.emailSentAt).toBeNull();
  });
});

describe("maintenanceTick", () => {
  it("never throws, even when a run fails", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const source = await getDataSource();
    const spy = vi.spyOn(source, "createQueryRunner").mockImplementation(() => {
      throw new Error("database unavailable");
    });
    await expect(maintenanceTick()).resolves.toBeUndefined();
    spy.mockRestore();
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
    await expect(maintenanceTick()).resolves.toBeUndefined();
  });
});
