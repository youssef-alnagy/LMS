import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuditLog } from "@/features/audit-log/server/audit-log.entity";
import { loansService } from "@/features/loans/server/loans.service";
import type { User } from "@/features/users/server/user.entity";
import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/auth/session-cookie";
import { repo } from "@/lib/database/database";
import { createBook, createLibrarian, createMember, seedPolicy } from "../../../test/circulation";
import { resetDatabase } from "../../../test/db";

/** Real routes + real services + database; only the session and the mailer are replaced. */
const mocks = vi.hoisted(() => ({ resolveSession: vi.fn(), sendEmail: vi.fn(async () => true) }));
vi.mock("@/lib/auth/current-user", () => ({ resolveSession: mocks.resolveSession }));
vi.mock("@/lib/auth/session", async () => ({
  ...(await vi.importActual<object>("@/lib/auth/session-cookie")),
  refreshSession: vi.fn(),
}));
vi.mock("@/lib/email/mailer", () => ({ sendEmail: mocks.sendEmail }));

import * as jobsRun from "./admin/jobs/run/route";
import * as fineList from "./fines/route";
import * as finePay from "./fines/[id]/pay/route";
import * as fineWaive from "./fines/[id]/waive/route";
import * as myFines from "./me/fines/route";
import * as memberFines from "./members/[id]/fines/route";
import * as myNotifications from "./me/notifications/route";
import * as unreadCount from "./me/notifications/unread-count/route";
import * as markRead from "./me/notifications/[id]/read/route";
import * as readAll from "./me/notifications/read-all/route";

type Handler = (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<Response>;

let librarian: User;
let admin: User;
let alice: User;
let bob: User;

function as(user: User | null) {
  mocks.resolveSession.mockResolvedValue(
    user
      ? {
          user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role, preferredLanguage: user.preferredLanguage },
          claims: { userId: user.id, role: user.role, issuedAt: Math.floor(Date.now() / 1000) },
        }
      : null,
  );
}

async function call(handler: Handler, method: string, params: Record<string, string> = {}, body?: unknown, search = "", headers = {}) {
  const request = new NextRequest(`http://localhost:3000/api/x${search}`, {
    method,
    headers: { host: "localhost:3000", cookie: `${CSRF_COOKIE}=tok`, [CSRF_HEADER]: "tok", "accept-language": "en", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const response = await handler(request, { params: Promise.resolve(params) });
  const text = await response.text();
  return { status: response.status, json: text ? (JSON.parse(text) as Record<string, unknown>) : null };
}

function setNow(isoInstant: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(isoInstant));
}

/** Two late loans of alice (fines 0.70 + 0.35 at the default 0.35 rate) and one of bob. */
async function seedFines() {
  setNow("2026-03-01T09:00:00Z");
  const first = await createBook({ title: "Dune" });
  const l1 = await loansService.issue(librarian.id, { memberId: alice.id, bookId: first.id });
  setNow("2026-03-02T09:00:00Z");
  const second = await createBook({ title: "Emma" });
  const l2 = await loansService.issue(librarian.id, { memberId: alice.id, bookId: second.id });
  const third = await createBook({ title: "Ulysses" });
  const l3 = await loansService.issue(librarian.id, { memberId: bob.id, bookId: third.id });
  setNow("2026-03-17T09:00:00Z");
  const fines = [];
  for (const loan of [l1, l2, l3]) fines.push((await loansService.returnLoan(loan.id, librarian.id)).fine!);
  vi.useRealTimers();
  return fines;
}

beforeEach(async () => {
  vi.useRealTimers();
  await resetDatabase();
  mocks.sendEmail.mockClear();
  await seedPolicy({ dailyFineRate: "0.35" });
  librarian = await createLibrarian({ email: "lib@test.local" });
  admin = await createLibrarian({ email: "admin@test.local", role: "ADMIN" });
  alice = await createMember({ email: "alice@test.local", fullName: "Alice" });
  bob = await createMember({ email: "bob@test.local", fullName: "Bob" });
});
afterEach(() => vi.useRealTimers());

describe("fines routes (real services)", () => {
  it("desk flow: list, pay (staff), waive (Admin, reason) with wire-format errors", async () => {
    const [f1, f2, f3] = await seedFines();

    as(librarian);
    const listed = await call(fineList.GET, "GET", {}, undefined, "?status=UNPAID");
    expect(listed.status).toBe(200);
    expect(listed.json).toMatchObject({ total: 3, page: 1, limit: 20, totalPages: 1 });

    const paid = await call(finePay.POST, "POST", { id: String(f1!.id) });
    expect(paid).toMatchObject({ status: 200, json: { status: "PAID", id: f1!.id } });
    const again = await call(finePay.POST, "POST", { id: String(f1!.id) });
    expect(again.json).toMatchObject({ statusCode: 409, error: "FINE_NOT_UNPAID" });
    expect(again.json?.message).toBe("This fine has already been paid or waived.");
    expect((await call(finePay.POST, "POST", { id: "9999" })).json).toMatchObject({ statusCode: 404, error: "FINE_NOT_FOUND" });

    // A Librarian cannot waive.
    expect((await call(fineWaive.POST, "POST", { id: String(f2!.id) }, { reason: "Library error" })).status).toBe(403);

    as(admin);
    const noReason = await call(fineWaive.POST, "POST", { id: String(f2!.id) }, {});
    expect(noReason.status).toBe(400);
    expect(noReason.json).toMatchObject({ error: "VALIDATION_ERROR", validationErrors: [{ field: "reason" }] });
    expect((await call(fineWaive.POST, "POST", { id: String(f2!.id) }, { reason: "ab" })).status).toBe(400);
    const waived = await call(fineWaive.POST, "POST", { id: String(f2!.id) }, { reason: "Library error" });
    expect(waived).toMatchObject({ status: 200, json: { status: "WAIVED", waiverReason: "Library error" } });
    expect(await (await repo(AuditLog)).count({ where: { action: "FINE_WAIVED" } })).toBe(1);

    const waivedAgain = await call(fineWaive.POST, "POST", { id: String(f2!.id) }, { reason: "Library error" });
    expect(waivedAgain.json).toMatchObject({ statusCode: 409, error: "FINE_NOT_UNPAID" });
    expect(await (await repo(AuditLog)).count({ where: { action: "FINE_WAIVED" } })).toBe(1);
    expect(f3!.status).toBe("UNPAID");
  });

  it("member fines: /me/fines carries unpaidTotal; /members/:id/fines is staff-only and 404s for non-members", async () => {
    const [f1] = await seedFines();
    as(alice);
    const mine = await call(myFines.GET, "GET", {}, undefined, "?limit=1");
    expect(mine.status).toBe(200);
    expect(mine.json).toMatchObject({ total: 2, totalPages: 2, unpaidTotal: "1.05" });
    expect((mine.json?.data as unknown[]).length).toBe(1);

    as(librarian);
    await call(finePay.POST, "POST", { id: String(f1!.id) });
    as(alice);
    expect((await call(myFines.GET, "GET")).json).toMatchObject({ unpaidTotal: "0.35" });

    as(bob);
    expect((await call(memberFines.GET, "GET", { id: String(alice.id) })).status).toBe(403);
    as(librarian);
    const profile = await call(memberFines.GET, "GET", { id: String(alice.id) });
    expect(profile).toMatchObject({ status: 200, json: { total: 2 } });
    expect((await call(memberFines.GET, "GET", { id: String(admin.id) })).json).toMatchObject({ statusCode: 404, error: "MEMBER_NOT_FOUND" });
    expect((await call(memberFines.GET, "GET", { id: "9999" })).status).toBe(404);
  });
});

describe("notification routes (real services)", () => {
  it("lists own notifications, counts unread, marks read (owner only) and read-all", async () => {
    await seedFines(); // each return created a FINE_CREATED notification (+ LOAN_ISSUED)
    as(alice);
    const list = await call(myNotifications.GET, "GET", {}, undefined, "?unreadOnly=true");
    expect(list.status).toBe(200);
    const rows = list.json?.data as { id: number; isRead: boolean; type: string }[];
    expect(rows).toHaveLength(4); // 2 issued + 2 fines
    expect(rows.every((n) => !n.isRead)).toBe(true);
    expect((await call(unreadCount.GET, "GET")).json).toEqual({ count: 4 });

    const first = rows[0]!;
    const read = await call(markRead.POST, "POST", { id: String(first.id) });
    expect(read).toEqual({ status: 204, json: null });
    expect((await call(unreadCount.GET, "GET")).json).toEqual({ count: 3 });
    expect((await call(markRead.POST, "POST", { id: String(first.id) })).status).toBe(204); // idempotent

    as(bob);
    const foreign = await call(markRead.POST, "POST", { id: String(first.id) });
    expect(foreign).toMatchObject({ status: 404, json: { error: "NOTIFICATION_NOT_FOUND" } });
    expect((await call(unreadCount.GET, "GET")).json).toEqual({ count: 2 });

    as(alice);
    expect((await call(readAll.POST, "POST")).status).toBe(204);
    expect((await call(unreadCount.GET, "GET")).json).toEqual({ count: 0 });
    expect((await call(myNotifications.GET, "GET", {}, undefined, "?unreadOnly=true")).json).toMatchObject({ total: 0 });
    expect((await call(unreadCount.GET, "GET")).status).toBe(200);
    as(bob);
    expect((await call(unreadCount.GET, "GET")).json).toEqual({ count: 2 });
  });
});

describe("POST /admin/jobs/run (real services)", () => {
  it("runs for an Admin, forbids staff/members, and rejects a bearer when CRON_SECRET is unset", async () => {
    as(admin);
    const run = await call(jobsRun.POST, "POST");
    expect(run.status).toBe(200);
    expect(run.json).toMatchObject({ ran: true, overdueMarked: 0, overdueNotified: 0, dueRemindersSent: 0, holdsExpired: 0 });
    expect(typeof run.json?.startedAt).toBe("string");

    as(librarian);
    expect((await call(jobsRun.POST, "POST")).status).toBe(403);
    as(alice);
    expect((await call(jobsRun.POST, "POST")).status).toBe(403);

    as(null);
    expect(process.env.CRON_SECRET ?? "").toBe("");
    for (const token of ["", "anything"]) {
      const res = await call(jobsRun.POST, "POST", {}, undefined, "", { cookie: "", authorization: `Bearer ${token}` });
      expect(res).toMatchObject({ status: 401, json: { error: "UNAUTHENTICATED" } });
    }
  });
});
