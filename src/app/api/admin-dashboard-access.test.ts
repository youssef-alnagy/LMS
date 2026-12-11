// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole } from "@/enums";
import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/auth/session-cookie";

/**
 * Route-level access matrix for policies, the audit log and both dashboards
 * (API_DESIGN §11, §13, §14, §16): real route handlers, mocked session, stubbed services.
 */
const mocks = vi.hoisted(() => ({
  resolveSession: vi.fn(),
  refreshSession: vi.fn(),
  policies: { getDto: vi.fn(async () => ({ ok: true })), update: vi.fn(async () => ({ ok: true })) },
  auditLog: { list: vi.fn(async () => ({ data: [], total: 0, page: 1, limit: 20, totalPages: 0 })) },
  dashboard: { staff: vi.fn(async () => ({ ok: true })), member: vi.fn(async () => ({ ok: true })) },
}));
vi.mock("@/lib/auth/current-user", () => ({ resolveSession: mocks.resolveSession }));
vi.mock("@/lib/auth/session", async () => ({
  ...(await vi.importActual<object>("@/lib/auth/session-cookie")),
  refreshSession: mocks.refreshSession,
}));
vi.mock("@/features/policies/server/policies.service", () => ({ policiesService: mocks.policies }));
vi.mock("@/features/audit-log/server/audit-log.service", () => ({ auditLogService: mocks.auditLog }));
vi.mock("@/features/dashboard/server/dashboard.service", () => ({ dashboardService: mocks.dashboard }));

import * as auditLogs from "./audit-logs/route";
import * as memberDashboard from "./dashboard/member/route";
import * as staffDashboard from "./dashboard/staff/route";
import * as policies from "./policies/route";

type Handler = (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<Response>;
type Who = "anonymous" | UserRole;

const validPolicy = {
  loanPeriodDays: 21,
  maxActiveLoans: 5,
  maxRenewals: 2,
  reservationHoldDays: 3,
  dailyFineRate: "2.00",
  fineCap: "100.00",
};

async function call(handler: Handler, method: string, who: Who, body?: unknown, search = "") {
  mocks.resolveSession.mockResolvedValue(
    who === "anonymous"
      ? null
      : {
          user: { id: 5, fullName: "U", email: "u@test.local", role: who, preferredLanguage: "en" },
          claims: { userId: 5, role: who, issuedAt: Math.floor(Date.now() / 1000) },
        },
  );
  const request = new NextRequest(`http://localhost:3000/api/x${search}`, {
    method,
    headers: { host: "localhost:3000", cookie: `${CSRF_COOKIE}=tok`, [CSRF_HEADER]: "tok" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const response = await handler(request, { params: Promise.resolve({}) });
  return { status: response.status, json: (await response.json()) as Record<string, unknown> };
}

const STAFF: Who[] = [UserRole.LIBRARIAN, UserRole.ADMIN];
const cases: { name: string; handler: Handler; method: string; body?: unknown; allowed: Who[] }[] = [
  { name: "GET /policies", handler: policies.GET, method: "GET", allowed: STAFF },
  { name: "PUT /policies", handler: policies.PUT, method: "PUT", body: validPolicy, allowed: [UserRole.ADMIN] },
  { name: "GET /audit-logs", handler: auditLogs.GET, method: "GET", allowed: [UserRole.ADMIN] },
  { name: "GET /dashboard/staff", handler: staffDashboard.GET, method: "GET", allowed: STAFF },
  { name: "GET /dashboard/member", handler: memberDashboard.GET, method: "GET", allowed: [UserRole.MEMBER] },
];

beforeEach(() => {
  mocks.resolveSession.mockReset();
  mocks.refreshSession.mockReset();
  for (const service of [mocks.policies, mocks.auditLog, mocks.dashboard]) {
    for (const spy of Object.values(service)) spy.mockClear();
  }
});

describe("policies / audit log / dashboards route access", () => {
  const everyone: Who[] = ["anonymous", UserRole.MEMBER, UserRole.LIBRARIAN, UserRole.ADMIN];
  for (const c of cases) {
    it(`${c.name}: allowed for ${c.allowed.join(", ")} only`, async () => {
      for (const who of everyone) {
        const { status } = await call(c.handler, c.method, who, c.body);
        if (c.allowed.includes(who)) expect(status, `${who}`).toBe(200);
        else expect(status, `${who}`).toBe(who === "anonymous" ? 401 : 403);
      }
    });
  }

  it("never reaches a service for a forbidden caller", async () => {
    await call(policies.PUT, "PUT", UserRole.LIBRARIAN, validPolicy);
    await call(policies.PUT, "PUT", UserRole.MEMBER, validPolicy);
    await call(policies.GET, "GET", UserRole.MEMBER);
    await call(auditLogs.GET, "GET", UserRole.LIBRARIAN);
    await call(staffDashboard.GET, "GET", UserRole.MEMBER);
    await call(memberDashboard.GET, "GET", UserRole.LIBRARIAN);
    await call(memberDashboard.GET, "GET", UserRole.ADMIN);
    expect(mocks.policies.update).not.toHaveBeenCalled();
    expect(mocks.policies.getDto).not.toHaveBeenCalled();
    expect(mocks.auditLog.list).not.toHaveBeenCalled();
    expect(mocks.dashboard.staff).not.toHaveBeenCalled();
    expect(mocks.dashboard.member).not.toHaveBeenCalled();
  });

  it("PUT /policies validates every value with field errors (400) and never calls the service", async () => {
    const invalid = [
      { ...validPolicy, loanPeriodDays: 0 },
      { ...validPolicy, maxActiveLoans: 51 },
      { ...validPolicy, maxRenewals: 11 },
      { ...validPolicy, reservationHoldDays: 31 },
      { ...validPolicy, dailyFineRate: "-1" },
      { ...validPolicy, fineCap: "abc" },
      { ...validPolicy, dailyFineRate: "5.00", fineCap: "4.00" },
      { loanPeriodDays: 14 },
      {},
    ];
    for (const body of invalid) {
      const { status } = await call(policies.PUT, "PUT", UserRole.ADMIN, body);
      expect(status, JSON.stringify(body)).toBe(400);
    }
    const capBelowRate = await call(policies.PUT, "PUT", UserRole.ADMIN, { ...validPolicy, dailyFineRate: "5.00", fineCap: "4.00" });
    expect(capBelowRate.json).toMatchObject({
      statusCode: 400,
      validationErrors: [{ field: "fineCap", message: expect.any(String) }],
    });
    expect(mocks.policies.update).not.toHaveBeenCalled();
  });

  it("PUT /policies passes the Admin's id and the parsed body to the service", async () => {
    await call(policies.PUT, "PUT", UserRole.ADMIN, { ...validPolicy, dailyFineRate: 2.5, fineCap: "50" });
    expect(mocks.policies.update).toHaveBeenCalledWith(5, { ...validPolicy, dailyFineRate: "2.50", fineCap: "50.00" });
  });

  it("GET /audit-logs validates the query (400) and passes filters through", async () => {
    expect((await call(auditLogs.GET, "GET", UserRole.ADMIN, undefined, "?action=NOPE")).status).toBe(400);
    expect((await call(auditLogs.GET, "GET", UserRole.ADMIN, undefined, "?from=2026-03-10&to=2026-03-01")).status).toBe(400);
    expect((await call(auditLogs.GET, "GET", UserRole.ADMIN, undefined, "?from=10-03-2026")).status).toBe(400);
    expect((await call(auditLogs.GET, "GET", UserRole.ADMIN, undefined, "?limit=1000")).status).toBe(400);
    expect(mocks.auditLog.list).not.toHaveBeenCalled();
    await call(auditLogs.GET, "GET", UserRole.ADMIN, undefined, "?action=FINE_WAIVED&actorId=3&from=2026-03-01&to=2026-03-10&page=2");
    expect(mocks.auditLog.list).toHaveBeenCalledWith(
      expect.objectContaining({ action: "FINE_WAIVED", actorId: 3, from: "2026-03-01", to: "2026-03-10", page: 2 }),
    );
  });

  it("the member dashboard is scoped to the caller", async () => {
    await call(memberDashboard.GET, "GET", UserRole.MEMBER);
    expect(mocks.dashboard.member).toHaveBeenCalledWith(5);
  });
});
