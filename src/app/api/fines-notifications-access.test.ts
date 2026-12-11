// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole } from "@/enums";
import { SESSION_REFRESH_AFTER_SECONDS } from "@/lib/auth/jwt";
import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/auth/session-cookie";

/**
 * Route-level access matrix for fines, notifications and the maintenance endpoint
 * (API_DESIGN §9, §10, §15, §16): real route handlers, mocked session, stubbed services.
 */
const mocks = vi.hoisted(() => {
  process.env.CRON_SECRET = "cron-test-secret";
  const stub = () => {
    const spies: Record<string, ReturnType<typeof vi.fn>> = {};
    return new Proxy(spies, {
      get: (target, key: string) => (target[key] ??= vi.fn(async () => ({ ok: true }))),
    });
  };
  return {
    resolveSession: vi.fn(),
    refreshSession: vi.fn(),
    fines: stub(),
    notifications: stub(),
    members: stub(),
    runMaintenance: vi.fn(async () => ({ ran: true })),
  };
});
vi.mock("@/lib/auth/current-user", () => ({ resolveSession: mocks.resolveSession }));
vi.mock("@/lib/auth/session", async () => ({
  ...(await vi.importActual<object>("@/lib/auth/session-cookie")),
  refreshSession: mocks.refreshSession,
}));
vi.mock("@/features/fines/server/fines.service", () => ({ finesService: mocks.fines }));
vi.mock("@/features/notifications/server/notifications.service", () => ({ notificationsService: mocks.notifications }));
vi.mock("@/features/members/server/members.service", () => ({ membersService: mocks.members }));
vi.mock("@/lib/jobs/run-maintenance", () => ({ runMaintenance: mocks.runMaintenance }));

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
type Who = "anonymous" | UserRole;

function session(role: UserRole, ageSeconds = 0) {
  return {
    user: { id: 5, fullName: "U", email: "u@test.local", role, preferredLanguage: "en" },
    claims: { userId: 5, role, issuedAt: Math.floor(Date.now() / 1000) - ageSeconds },
  };
}

async function call(
  handler: Handler,
  method: string,
  who: Who,
  params: Record<string, string> = {},
  body?: unknown,
  search = "",
  extraHeaders: Record<string, string> = {},
  ageSeconds = 0,
) {
  mocks.resolveSession.mockResolvedValue(who === "anonymous" ? null : session(who, ageSeconds));
  const request = new NextRequest(`http://localhost:3000/api/x${search}`, {
    method,
    headers: { host: "localhost:3000", cookie: `${CSRF_COOKIE}=tok`, [CSRF_HEADER]: "tok", ...extraHeaders },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return (await handler(request, { params: Promise.resolve(params) })).status;
}

const ids = { id: "7" };
interface Case {
  name: string;
  handler: Handler;
  method: string;
  params?: Record<string, string>;
  body?: unknown;
  search?: string;
  allowed: Who[];
}
const STAFF: Who[] = [UserRole.LIBRARIAN, UserRole.ADMIN];
const MEMBER: Who[] = [UserRole.MEMBER];
const ADMIN: Who[] = [UserRole.ADMIN];
const ANY_USER: Who[] = [UserRole.MEMBER, UserRole.LIBRARIAN, UserRole.ADMIN];

const cases: Case[] = [
  { name: "GET /fines", handler: fineList.GET, method: "GET", allowed: STAFF },
  { name: "POST /fines/:id/pay", handler: finePay.POST, method: "POST", params: ids, allowed: STAFF },
  { name: "POST /fines/:id/waive", handler: fineWaive.POST, method: "POST", params: ids, body: { reason: "Library error" }, allowed: ADMIN },
  { name: "GET /me/fines", handler: myFines.GET, method: "GET", allowed: MEMBER },
  { name: "GET /members/:id/fines", handler: memberFines.GET, method: "GET", params: ids, allowed: STAFF },
  { name: "GET /me/notifications", handler: myNotifications.GET, method: "GET", allowed: ANY_USER },
  { name: "GET /me/notifications/unread-count", handler: unreadCount.GET, method: "GET", allowed: ANY_USER },
  { name: "POST /me/notifications/:id/read", handler: markRead.POST, method: "POST", params: ids, allowed: ANY_USER },
  { name: "POST /me/notifications/read-all", handler: readAll.POST, method: "POST", allowed: ANY_USER },
  { name: "POST /admin/jobs/run", handler: jobsRun.POST, method: "POST", allowed: ADMIN },
];

beforeEach(() => {
  mocks.resolveSession.mockReset();
  mocks.refreshSession.mockReset();
  mocks.runMaintenance.mockClear();
  for (const stub of [mocks.fines, mocks.notifications, mocks.members]) {
    for (const key of ["list", "listMine", "listForMember", "pay", "waive", "markRead", "markAllRead", "unreadCount", "assertMemberExists"]) {
      stub[key]?.mockClear();
    }
  }
});

describe("fines / notifications / jobs route access", () => {
  const everyone: Who[] = ["anonymous", UserRole.MEMBER, UserRole.LIBRARIAN, UserRole.ADMIN];
  for (const c of cases) {
    it(`${c.name}: allowed for ${c.allowed.join(", ")} only`, async () => {
      for (const who of everyone) {
        const status = await call(c.handler, c.method, who, c.params, c.body, c.search);
        if (c.allowed.includes(who)) expect([200, 201, 204], `${who}`).toContain(status);
        else expect(status, `${who}`).toBe(who === "anonymous" ? 401 : 403);
      }
    });
  }

  it("never reaches a service for a forbidden caller", async () => {
    await call(finePay.POST, "POST", UserRole.MEMBER, ids);
    await call(fineWaive.POST, "POST", UserRole.LIBRARIAN, ids, { reason: "Library error" });
    await call(myFines.GET, "GET", UserRole.LIBRARIAN);
    await call(jobsRun.POST, "POST", UserRole.LIBRARIAN);
    await call(jobsRun.POST, "POST", UserRole.MEMBER);
    expect(mocks.fines.pay).not.toHaveBeenCalled();
    expect(mocks.fines.waive).not.toHaveBeenCalled();
    expect(mocks.fines.listMine).not.toHaveBeenCalled();
    expect(mocks.runMaintenance).not.toHaveBeenCalled();
  });

  it("validates ids, the waiver reason and queries (400)", async () => {
    expect(await call(finePay.POST, "POST", UserRole.LIBRARIAN, { id: "abc" })).toBe(400);
    expect(await call(fineWaive.POST, "POST", UserRole.ADMIN, ids, {})).toBe(400);
    expect(await call(fineWaive.POST, "POST", UserRole.ADMIN, ids, { reason: "  " })).toBe(400);
    expect(await call(fineWaive.POST, "POST", UserRole.ADMIN, ids, { reason: "ab" })).toBe(400);
    expect(await call(fineWaive.POST, "POST", UserRole.ADMIN, ids, { reason: "x".repeat(501) })).toBe(400);
    expect(await call(fineList.GET, "GET", UserRole.LIBRARIAN, {}, undefined, "?status=NOPE")).toBe(400);
    expect(await call(myFines.GET, "GET", UserRole.MEMBER, {}, undefined, "?limit=1000")).toBe(400);
    expect(await call(markRead.POST, "POST", UserRole.MEMBER, { id: "x" })).toBe(400);
    expect(mocks.fines.waive).not.toHaveBeenCalled();
  });

  it("passes the caller to the services", async () => {
    await call(finePay.POST, "POST", UserRole.LIBRARIAN, ids);
    expect(mocks.fines.pay).toHaveBeenCalledWith(7, 5);
    await call(fineWaive.POST, "POST", UserRole.ADMIN, ids, { reason: "Library error" });
    expect(mocks.fines.waive).toHaveBeenCalledWith(7, 5, "Library error");
    await call(myFines.GET, "GET", UserRole.MEMBER, {}, undefined, "?status=UNPAID");
    expect(mocks.fines.listMine).toHaveBeenCalledWith(5, expect.objectContaining({ status: "UNPAID" }));
    await call(memberFines.GET, "GET", UserRole.LIBRARIAN, ids);
    expect(mocks.members.assertMemberExists).toHaveBeenCalledWith(7);
    expect(mocks.fines.listForMember).toHaveBeenCalledWith(7, expect.objectContaining({ page: 1 }));
    await call(markRead.POST, "POST", UserRole.MEMBER, ids);
    expect(mocks.notifications.markRead).toHaveBeenCalledWith(5, 7);
    await call(readAll.POST, "POST", UserRole.MEMBER);
    expect(mocks.notifications.markAllRead).toHaveBeenCalledWith(5);
    await call(myNotifications.GET, "GET", UserRole.MEMBER, {}, undefined, "?unreadOnly=true");
    expect(mocks.notifications.list).toHaveBeenCalledWith(5, expect.objectContaining({ unreadOnly: true }));
  });

  it("answers 204 with no body for mark-read and read-all", async () => {
    expect(await call(markRead.POST, "POST", UserRole.MEMBER, ids)).toBe(204);
    expect(await call(readAll.POST, "POST", UserRole.MEMBER)).toBe(204);
  });

  it("unread-count is passive: an old session is not re-issued, while a normal route re-issues it", async () => {
    const old = SESSION_REFRESH_AFTER_SECONDS + 600;
    mocks.notifications.unreadCount!.mockResolvedValue(3);
    expect(await call(unreadCount.GET, "GET", UserRole.MEMBER, {}, undefined, "", {}, old)).toBe(200);
    expect(mocks.refreshSession).not.toHaveBeenCalled();
    expect(await call(myNotifications.GET, "GET", UserRole.MEMBER, {}, undefined, "", {}, old)).toBe(200);
    expect(mocks.refreshSession).toHaveBeenCalledTimes(1);
  });
});

describe("POST /admin/jobs/run with a cron bearer token", () => {
  const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
  /** A cron call has no session, no CSRF cookie and no Origin. */
  async function cron(headers: Record<string, string>) {
    mocks.resolveSession.mockResolvedValue(null);
    const request = new NextRequest("http://localhost:3000/api/admin/jobs/run", { method: "POST", headers });
    const response = await jobsRun.POST(request, { params: Promise.resolve({}) });
    return { status: response.status, json: (await response.json()) as Record<string, unknown> };
  }

  it("accepts the configured secret without a session or CSRF token", async () => {
    const { status, json } = await cron(bearer("cron-test-secret"));
    expect(status).toBe(200);
    expect(json).toEqual({ ran: true });
    expect(mocks.runMaintenance).toHaveBeenCalledTimes(1);
  });

  it("rejects a wrong or missing secret with the standard 401 body", async () => {
    for (const headers of [bearer("wrong"), bearer(""), {}, { authorization: "cron-test-secret" }]) {
      const { status, json } = await cron(headers);
      expect(status).toBe(401);
      expect(json).toMatchObject({ statusCode: 401, error: "UNAUTHENTICATED" });
    }
    expect(mocks.runMaintenance).not.toHaveBeenCalled();
  });

  it("a wrong bearer does not lift a Member's 403, and a valid bearer works alongside any session", async () => {
    expect(await call(jobsRun.POST, "POST", UserRole.MEMBER, {}, undefined, "", bearer("wrong"))).toBe(403);
    expect(await call(jobsRun.POST, "POST", UserRole.MEMBER, {}, undefined, "", bearer("cron-test-secret"))).toBe(200);
  });
});
