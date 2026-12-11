import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Notification } from "@/features/notifications/server/notification.entity";
import type { User } from "@/features/users/server/user.entity";
import { getDataSource, repo } from "@/lib/database/database";
import { createBook, createLibrarian, createMember, seedPolicy } from "../../../../test/circulation";
import { resetDatabase } from "../../../../test/db";
import { Loan } from "./loan.entity";
import { markOverdueLoans, sendDueReminders } from "./loan.jobs";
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
  bob = await createMember({ email: "bob@test.local", fullName: "Bob", preferredLanguage: "ar" });
});
afterEach(() => vi.useRealTimers());

function setToday(isoInstant: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(isoInstant));
}

async function issueOn(isoInstant: string, member: User, title = "Dune") {
  setToday(isoInstant);
  const book = await createBook({ title });
  return loansService.issue(librarian.id, { memberId: member.id, bookId: book.id });
}

const notes = async (type: string, userId?: number) =>
  (await repo(Notification)).find({ where: { type: type as never, ...(userId ? { userId } : {}) }, order: { id: "ASC" } });
const loanRow = async (id: number) => (await repo(Loan)).findOneByOrFail({ id });

describe("markOverdueLoans", () => {
  it("marks past-due ACTIVE loans OVERDUE and notifies once; the due day itself is not overdue", async () => {
    const late = await issueOn("2026-03-01T09:00:00Z", alice, "Late"); // due 03-15
    const dueToday = await issueOn("2026-03-02T09:00:00Z", alice, "Today"); // due 03-16
    const future = await issueOn("2026-03-10T09:00:00Z", bob, "Future"); // due 03-24

    setToday("2026-03-16T09:00:00Z");
    expect(await markOverdueLoans()).toEqual({ marked: 1, notified: 1 });
    expect((await loanRow(late.id)).status).toBe("OVERDUE");
    expect((await loanRow(dueToday.id)).status).toBe("ACTIVE");
    expect((await loanRow(future.id)).status).toBe("ACTIVE");

    const [note] = await notes("LOAN_OVERDUE");
    expect(note).toMatchObject({ userId: alice.id, link: "/my/loans" });
    expect(note?.message).toContain("Late");
    expect(note?.message).toContain("15 Mar 2026");
    expect(note?.emailSentAt).not.toBeNull();
    expect((await loanRow(late.id)).overdueNotifiedAt).not.toBeNull();
  });

  it("is idempotent: running twice leaves one LOAN_OVERDUE per loan", async () => {
    const a = await issueOn("2026-03-01T09:00:00Z", alice, "A");
    const b = await issueOn("2026-03-01T09:00:00Z", bob, "B");
    setToday("2026-03-20T09:00:00Z");
    expect(await markOverdueLoans()).toEqual({ marked: 2, notified: 2 });
    sendEmail.mockClear();
    expect(await markOverdueLoans()).toEqual({ marked: 0, notified: 0 });
    expect(await notes("LOAN_OVERDUE", alice.id)).toHaveLength(1);
    expect(await notes("LOAN_OVERDUE", bob.id)).toHaveLength(1);
    expect(sendEmail).not.toHaveBeenCalled();
    expect([(await loanRow(a.id)).status, (await loanRow(b.id)).status]).toEqual(["OVERDUE", "OVERDUE"]);
  });

  it("catches up on a loan that has been overdue for days when no run happened", async () => {
    const loan = await issueOn("2026-03-01T09:00:00Z", alice);
    setToday("2026-04-10T09:00:00Z"); // 26 days overdue, the job never ran
    expect(await markOverdueLoans()).toEqual({ marked: 1, notified: 1 });
    expect((await loanRow(loan.id)).status).toBe("OVERDUE");
  });

  it("notifies an already-OVERDUE loan that was never notified, but never twice", async () => {
    const loan = await issueOn("2026-03-01T09:00:00Z", alice);
    await (await getDataSource()).query(`UPDATE loans SET status = 'OVERDUE' WHERE id = $1`, [loan.id]);
    setToday("2026-03-20T09:00:00Z");
    expect(await markOverdueLoans()).toEqual({ marked: 0, notified: 1 });
    expect(await markOverdueLoans()).toEqual({ marked: 0, notified: 0 });
  });

  it("skips returned loans and renders the notification in the member's language", async () => {
    const returned = await issueOn("2026-03-01T09:00:00Z", alice, "Back");
    const arabic = await issueOn("2026-03-01T09:00:00Z", bob, "Kitab");
    setToday("2026-03-14T09:00:00Z");
    await loansService.returnLoan(returned.id, librarian.id);
    setToday("2026-03-20T09:00:00Z");
    expect(await markOverdueLoans()).toEqual({ marked: 1, notified: 1 });
    expect((await loanRow(returned.id)).status).toBe("RETURNED");
    const [note] = await notes("LOAN_OVERDUE");
    expect(note).toMatchObject({ userId: bob.id });
    expect(note?.message).toMatch(/[؀-ۿ]/);
    expect(arabic.id).toBeGreaterThan(0);
  });

  it("a failing email does not roll back the status change or the notification row", async () => {
    sendEmail.mockResolvedValue(false);
    const loan = await issueOn("2026-03-01T09:00:00Z", alice);
    setToday("2026-03-20T09:00:00Z");
    expect(await markOverdueLoans()).toEqual({ marked: 1, notified: 1 });
    expect((await loanRow(loan.id)).status).toBe("OVERDUE");
    const [note] = await notes("LOAN_OVERDUE");
    expect(note?.emailSentAt).toBeNull();

    sendEmail.mockRejectedValue(new Error("smtp down"));
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const second = await issueOn("2026-03-02T09:00:00Z", bob, "Other");
    setToday("2026-03-30T09:00:00Z");
    await expect(markOverdueLoans()).resolves.toEqual({ marked: 1, notified: 1 });
    expect((await loanRow(second.id)).status).toBe("OVERDUE");
    errors.mockRestore();
  });

  it("two overlapping runs produce one notification per loan, and a row locked elsewhere is skipped", async () => {
    const a = await issueOn("2026-03-01T09:00:00Z", alice, "A");
    const b = await issueOn("2026-03-01T09:00:00Z", bob, "B");
    setToday("2026-03-20T09:00:00Z");
    const dataSource = await getDataSource();
    const runner = dataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      await runner.query(`SELECT id FROM loans WHERE id = $1 FOR UPDATE`, [b.id]); // e.g. a return in flight
      expect(await markOverdueLoans()).toEqual({ marked: 1, notified: 1 });
      expect((await loanRow(a.id)).status).toBe("OVERDUE");
      expect((await loanRow(b.id)).status).toBe("ACTIVE");
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
    const [x, y] = await Promise.all([markOverdueLoans(), markOverdueLoans()]);
    expect(x.notified + y.notified).toBe(1);
    expect(await notes("LOAN_OVERDUE")).toHaveLength(2);
  });

  it("processes more loans than one batch", async () => {
    const book = await createBook({ copies: 60 });
    setToday("2026-03-01T09:00:00Z");
    const members = await Promise.all(Array.from({ length: 55 }, (_, i) => createMember({ email: `m${i}@test.local` })));
    for (const member of members) await loansService.issue(librarian.id, { memberId: member.id, bookId: book.id });
    setToday("2026-03-20T09:00:00Z");
    expect(await markOverdueLoans()).toEqual({ marked: 55, notified: 55 });
    expect(await markOverdueLoans()).toEqual({ marked: 0, notified: 0 });
  });
});

describe("sendDueReminders", () => {
  it("reminds loans due today..today+2 once and leaves later loans alone", async () => {
    const d0 = await issueOn("2026-03-01T09:00:00Z", alice, "DueToday"); // due 03-15
    const d2 = await issueOn("2026-03-03T09:00:00Z", alice, "DueIn2"); // due 03-17
    const d3 = await issueOn("2026-03-04T09:00:00Z", bob, "DueIn3"); // due 03-18
    setToday("2026-03-15T09:00:00Z");
    expect(await sendDueReminders()).toBe(2);
    const list = await notes("LOAN_DUE_SOON");
    expect(list.map((n) => n.userId)).toEqual([alice.id, alice.id]);
    expect(list.map((n) => n.message.includes("DueToday") || n.message.includes("DueIn2"))).toEqual([true, true]);
    expect((await loanRow(d0.id)).dueReminderSentAt).not.toBeNull();
    expect((await loanRow(d2.id)).dueReminderSentAt).not.toBeNull();
    expect((await loanRow(d3.id)).dueReminderSentAt).toBeNull();
  });

  it("is idempotent: twice in a day (and on the next day) sends one reminder per loan", async () => {
    await issueOn("2026-03-01T09:00:00Z", alice);
    setToday("2026-03-14T09:00:00Z");
    expect(await sendDueReminders()).toBe(1);
    expect(await sendDueReminders()).toBe(0);
    setToday("2026-03-15T09:00:00Z");
    expect(await sendDueReminders()).toBe(0);
    expect(await notes("LOAN_DUE_SOON")).toHaveLength(1);
    expect(sendEmail).toHaveBeenCalledTimes(2); // LOAN_ISSUED + one reminder
  });

  it("a missed run catches up: a loan already inside the window is still reminded", async () => {
    await issueOn("2026-03-01T09:00:00Z", alice); // due 03-15; the job did not run on 03-13
    setToday("2026-03-15T20:00:00Z");
    expect(await sendDueReminders()).toBe(1);
  });

  it("does not remind overdue or returned loans", async () => {
    const returned = await issueOn("2026-03-01T09:00:00Z", alice, "Back");
    await issueOn("2026-03-01T09:00:00Z", bob, "Late");
    setToday("2026-03-14T09:00:00Z");
    await loansService.returnLoan(returned.id, librarian.id);
    setToday("2026-03-16T09:00:00Z");
    await markOverdueLoans();
    expect(await sendDueReminders()).toBe(0);
    expect(await notes("LOAN_DUE_SOON")).toHaveLength(0);
  });

  it("renewing after a reminder allows a new reminder for the new due date", async () => {
    const loan = await issueOn("2026-03-01T09:00:00Z", alice); // due 03-15
    setToday("2026-03-13T09:00:00Z");
    expect(await sendDueReminders()).toBe(1);
    await loansService.renew(loan.id, { id: alice.id, role: "MEMBER" });
    expect((await loanRow(loan.id)).dueReminderSentAt).toBeNull();
    expect((await loanRow(loan.id)).dueDate).toBe("2026-03-29");

    expect(await sendDueReminders()).toBe(0); // new due date is far away
    setToday("2026-03-27T09:00:00Z");
    expect(await sendDueReminders()).toBe(1);
    expect(await sendDueReminders()).toBe(0);
    expect(await notes("LOAN_DUE_SOON", alice.id)).toHaveLength(2);
  });

  it("renders in the member's language and survives an SMTP failure", async () => {
    sendEmail.mockResolvedValue(false);
    await issueOn("2026-03-01T09:00:00Z", bob);
    setToday("2026-03-14T09:00:00Z");
    expect(await sendDueReminders()).toBe(1);
    const [note] = await notes("LOAN_DUE_SOON");
    expect(note?.message).toMatch(/[؀-ۿ]/);
    expect(note?.emailSentAt).toBeNull();
    expect((await (await repo(Loan)).findOneByOrFail({ memberId: bob.id })).dueReminderSentAt).not.toBeNull();
  });
});
