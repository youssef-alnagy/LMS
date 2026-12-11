// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole } from "@/enums";
import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/auth/session-cookie";

/**
 * Route-level access matrix for members and staff accounts (API_DESIGN §5–6, §16): the real route
 * handlers run with a mocked session and stubbed services, so only the apiHandler wiring is tested.
 */
const mocks = vi.hoisted(() => {
  const stub = () => {
    const spies: Record<string, ReturnType<typeof vi.fn>> = {};
    return new Proxy(spies, {
      get: (target, key: string) => (target[key] ??= vi.fn(async () => ({ ok: true }))),
    });
  };
  return { resolveSession: vi.fn(), members: stub(), staff: stub() };
});
vi.mock("@/lib/auth/current-user", () => ({ resolveSession: mocks.resolveSession }));
vi.mock("@/lib/auth/session", async () => ({
  ...(await vi.importActual<object>("@/lib/auth/session-cookie")),
  refreshSession: vi.fn(),
}));
vi.mock("@/features/members/server/members.service", () => ({ membersService: mocks.members }));
vi.mock("@/features/users/server/staff.service", () => ({ staffService: mocks.staff }));

import * as memberRoot from "./members/route";
import * as memberLookup from "./members/lookup/route";
import * as memberOne from "./members/[id]/route";
import * as memberStatus from "./members/[id]/status/route";
import * as userRoot from "./users/route";
import * as userOne from "./users/[id]/route";
import * as userRole from "./users/[id]/role/route";
import * as userStatus from "./users/[id]/status/route";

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

const validMember = { fullName: "Sara Ali", email: "sara@test.local", preferredLanguage: "ar", password: "Member123" };
const validStaff = { ...validMember, role: "LIBRARIAN" };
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
const ADMIN: Who[] = [UserRole.ADMIN];

const cases: Case[] = [
  { name: "GET /members", handler: memberRoot.GET, method: "GET", allowed: STAFF },
  { name: "POST /members", handler: memberRoot.POST, method: "POST", body: validMember, allowed: STAFF },
  { name: "GET /members/lookup", handler: memberLookup.GET, method: "GET", search: "?q=7", allowed: STAFF },
  { name: "GET /members/:id", handler: memberOne.GET, method: "GET", params: ids, allowed: STAFF },
  { name: "PATCH /members/:id", handler: memberOne.PATCH, method: "PATCH", params: ids, body: { fullName: "Sara B" }, allowed: STAFF },
  { name: "POST /members/:id/status", handler: memberStatus.POST, method: "POST", params: ids, body: { status: "SUSPENDED" }, allowed: STAFF },
  { name: "GET /users", handler: userRoot.GET, method: "GET", allowed: ADMIN },
  { name: "GET /users/:id", handler: userOne.GET, method: "GET", params: ids, allowed: ADMIN },
  { name: "POST /users", handler: userRoot.POST, method: "POST", body: validStaff, allowed: ADMIN },
  { name: "PATCH /users/:id", handler: userOne.PATCH, method: "PATCH", params: ids, body: { fullName: "Lena L." }, allowed: ADMIN },
  { name: "PATCH /users/:id/role", handler: userRole.PATCH, method: "PATCH", params: ids, body: { role: "ADMIN" }, allowed: ADMIN },
  { name: "PATCH /users/:id/status", handler: userStatus.PATCH, method: "PATCH", params: ids, body: { status: "ACTIVE" }, allowed: ADMIN },
];

beforeEach(() => {
  mocks.resolveSession.mockReset();
  for (const stub of [mocks.members, mocks.staff]) for (const key of ["list", "get", "create", "lookup", "getById", "update", "setStatus", "changeRole"]) stub[key]?.mockClear();
});

describe("people route access", () => {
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
    await call(userRoot.GET, "GET", UserRole.LIBRARIAN);
    await call(userRole.PATCH, "PATCH", UserRole.LIBRARIAN, ids, { role: "ADMIN" });
    await call(memberRoot.GET, "GET", UserRole.MEMBER);
    await call(userOne.GET, "GET", UserRole.MEMBER, ids);
    expect(mocks.staff.list).not.toHaveBeenCalled();
    expect(mocks.staff.get).not.toHaveBeenCalled();
    expect(mocks.staff.changeRole).not.toHaveBeenCalled();
    expect(mocks.members.list).not.toHaveBeenCalled();
  });

  it("validates ids, bodies and queries (400)", async () => {
    expect(await call(memberOne.GET, "GET", UserRole.LIBRARIAN, { id: "abc" })).toBe(400);
    expect(await call(memberStatus.POST, "POST", UserRole.LIBRARIAN, ids, { status: "PENDING" })).toBe(400);
    expect(await call(memberRoot.POST, "POST", UserRole.LIBRARIAN, {}, { ...validMember, email: "nope" })).toBe(400);
    expect(await call(memberLookup.GET, "GET", UserRole.LIBRARIAN, {}, undefined, "")).toBe(400);
    expect(await call(userRoot.POST, "POST", UserRole.ADMIN, {}, { ...validStaff, role: "MEMBER" })).toBe(400);
    expect(await call(userOne.GET, "GET", UserRole.ADMIN, { id: "abc" })).toBe(400);
    expect(await call(userStatus.PATCH, "PATCH", UserRole.ADMIN, ids, { status: "SUSPENDED" })).toBe(400);
    expect(await call(userRole.PATCH, "PATCH", UserRole.ADMIN, ids, { role: "ROOT" })).toBe(400);
  });

  it("passes the caller id to the role and status services", async () => {
    await call(userRole.PATCH, "PATCH", UserRole.ADMIN, ids, { role: "ADMIN" });
    expect(mocks.staff.changeRole).toHaveBeenCalledWith(5, 7, { role: "ADMIN" });
    await call(userStatus.PATCH, "PATCH", UserRole.ADMIN, ids, { status: "DEACTIVATED" });
    expect(mocks.staff.setStatus).toHaveBeenCalledWith(5, 7, { status: "DEACTIVATED" });
  });
});
