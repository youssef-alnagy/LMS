// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole } from "@/enums";
import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/auth/session-cookie";

/**
 * Route-level access matrix for circulation (API_DESIGN §7–8, §16): the real route handlers run
 * with a mocked session and stubbed services, so only the apiHandler wiring is tested.
 */
const mocks = vi.hoisted(() => {
  const stub = () => {
    const spies: Record<string, ReturnType<typeof vi.fn>> = {};
    return new Proxy(spies, {
      get: (target, key: string) => (target[key] ??= vi.fn(async () => ({ ok: true }))),
    });
  };
  return { resolveSession: vi.fn(), loans: stub(), reservations: stub(), members: stub() };
});
vi.mock("@/lib/auth/current-user", () => ({ resolveSession: mocks.resolveSession }));
vi.mock("@/lib/auth/session", async () => ({
  ...(await vi.importActual<object>("@/lib/auth/session-cookie")),
  refreshSession: vi.fn(),
}));
vi.mock("@/features/loans/server/loans.service", () => ({ loansService: mocks.loans }));
vi.mock("@/features/reservations/server/reservations.service", () => ({ reservationsService: mocks.reservations }));
vi.mock("@/features/members/server/members.service", () => ({ membersService: mocks.members }));

import * as loanRoot from "./loans/route";
import * as loanLookup from "./loans/active-lookup/route";
import * as loanOne from "./loans/[id]/route";
import * as loanReturn from "./loans/[id]/return/route";
import * as loanRenew from "./loans/[id]/renew/route";
import * as reservationRoot from "./reservations/route";
import * as reservationCancel from "./reservations/[id]/cancel/route";
import * as myLoans from "./me/loans/route";
import * as myReservations from "./me/reservations/route";
import * as memberLoans from "./members/[id]/loans/route";
import * as memberReservations from "./members/[id]/reservations/route";

type Handler = (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<Response>;
type Who = "anonymous" | UserRole;

function session(role: UserRole) {
  return {
    user: { id: 5, fullName: "U", email: "u@test.local", role, preferredLanguage: "en" },
    claims: { userId: 5, role, issuedAt: Math.floor(Date.now() / 1000) },
  };
}

async function call(
  handler: Handler,
  method: string,
  who: Who,
  params: Record<string, string> = {},
  body?: unknown,
  search = "",
) {
  mocks.resolveSession.mockResolvedValue(who === "anonymous" ? null : session(who));
  const request = new NextRequest(`http://localhost:3000/api/x${search}`, {
    method,
    headers: { host: "localhost:3000", cookie: `${CSRF_COOKIE}=tok`, [CSRF_HEADER]: "tok" },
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
const ANY_USER: Who[] = [UserRole.MEMBER, UserRole.LIBRARIAN, UserRole.ADMIN];

const cases: Case[] = [
  { name: "GET /loans", handler: loanRoot.GET, method: "GET", allowed: STAFF },
  { name: "POST /loans", handler: loanRoot.POST, method: "POST", body: { memberId: 7, bookId: 3 }, allowed: STAFF },
  { name: "GET /loans/active-lookup", handler: loanLookup.GET, method: "GET", search: "?q=9780451524935", allowed: STAFF },
  { name: "GET /loans/:id", handler: loanOne.GET, method: "GET", params: ids, allowed: ANY_USER },
  { name: "POST /loans/:id/return", handler: loanReturn.POST, method: "POST", params: ids, allowed: STAFF },
  { name: "POST /loans/:id/renew", handler: loanRenew.POST, method: "POST", params: ids, allowed: ANY_USER },
  { name: "GET /reservations", handler: reservationRoot.GET, method: "GET", allowed: STAFF },
  { name: "POST /reservations", handler: reservationRoot.POST, method: "POST", body: { bookId: 3 }, allowed: ANY_USER },
  { name: "POST /reservations/:id/cancel", handler: reservationCancel.POST, method: "POST", params: ids, allowed: MEMBER },
  { name: "GET /me/loans", handler: myLoans.GET, method: "GET", allowed: MEMBER },
  { name: "GET /me/reservations", handler: myReservations.GET, method: "GET", allowed: MEMBER },
  { name: "GET /members/:id/loans", handler: memberLoans.GET, method: "GET", params: ids, allowed: STAFF },
  { name: "GET /members/:id/reservations", handler: memberReservations.GET, method: "GET", params: ids, allowed: STAFF },
];

beforeEach(() => {
  mocks.resolveSession.mockReset();
  for (const stub of [mocks.loans, mocks.reservations, mocks.members]) {
    for (const key of ["issue", "list", "returnLoan", "renew", "getById", "activeLookup", "create", "cancel", "listForMember", "assertMemberExists"]) {
      stub[key]?.mockClear();
    }
  }
});

describe("circulation route access", () => {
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
    await call(loanRoot.POST, "POST", UserRole.MEMBER, {}, { memberId: 7, bookId: 3 });
    await call(loanReturn.POST, "POST", UserRole.MEMBER, ids);
    await call(reservationCancel.POST, "POST", UserRole.LIBRARIAN, ids);
    await call(reservationCancel.POST, "POST", UserRole.ADMIN, ids);
    await call(myLoans.GET, "GET", UserRole.LIBRARIAN);
    expect(mocks.loans.issue).not.toHaveBeenCalled();
    expect(mocks.loans.returnLoan).not.toHaveBeenCalled();
    expect(mocks.reservations.cancel).not.toHaveBeenCalled();
    expect(mocks.loans.listForMember).not.toHaveBeenCalled();
  });

  it("validates ids, bodies and queries (400)", async () => {
    expect(await call(loanOne.GET, "GET", UserRole.LIBRARIAN, { id: "abc" })).toBe(400);
    expect(await call(loanRoot.POST, "POST", UserRole.LIBRARIAN, {}, { memberId: 7 })).toBe(400);
    expect(await call(loanRoot.POST, "POST", UserRole.LIBRARIAN, {}, { memberId: 7, isbn: "123" })).toBe(400);
    expect(await call(loanLookup.GET, "GET", UserRole.LIBRARIAN, {}, undefined, "")).toBe(400);
    expect(await call(reservationRoot.POST, "POST", UserRole.MEMBER, {}, {})).toBe(400);
    expect(await call(myLoans.GET, "GET", UserRole.MEMBER, {}, undefined, "?scope=all")).toBe(400);
  });

  it("passes the caller to the services (staff id on issue/return, actor on renew/reserve/cancel)", async () => {
    await call(loanRoot.POST, "POST", UserRole.LIBRARIAN, {}, { memberId: 7, bookId: 3 });
    expect(mocks.loans.issue).toHaveBeenCalledWith(5, { memberId: 7, bookId: 3 });
    await call(loanReturn.POST, "POST", UserRole.ADMIN, ids);
    expect(mocks.loans.returnLoan).toHaveBeenCalledWith(7, 5);
    await call(loanRenew.POST, "POST", UserRole.MEMBER, ids);
    expect(mocks.loans.renew).toHaveBeenCalledWith(7, expect.objectContaining({ id: 5, role: UserRole.MEMBER }));
    await call(reservationRoot.POST, "POST", UserRole.MEMBER, {}, { bookId: 3 });
    expect(mocks.reservations.create).toHaveBeenCalledWith(expect.objectContaining({ id: 5, role: UserRole.MEMBER }), { bookId: 3 });
    await call(reservationCancel.POST, "POST", UserRole.MEMBER, ids);
    expect(mocks.reservations.cancel).toHaveBeenCalledWith(7, expect.objectContaining({ id: 5 }));
    await call(myLoans.GET, "GET", UserRole.MEMBER);
    expect(mocks.loans.listForMember).toHaveBeenCalledWith(5, expect.objectContaining({ scope: "current" }));
  });

  it("member sub-resources check the member exists first (404 for staff ids)", async () => {
    await call(memberLoans.GET, "GET", UserRole.LIBRARIAN, ids);
    expect(mocks.members.assertMemberExists).toHaveBeenCalledWith(7);
    expect(mocks.loans.listForMember).toHaveBeenCalledWith(7, expect.objectContaining({ scope: "current" }));
  });
});
