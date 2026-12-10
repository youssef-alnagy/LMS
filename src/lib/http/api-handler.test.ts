// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole } from "@/enums";
import { z } from "zod";
import { SESSION_REFRESH_AFTER_SECONDS } from "@/lib/auth/jwt";

const mocks = vi.hoisted(() => ({ resolveSession: vi.fn(), refreshSession: vi.fn(async () => undefined) }));
vi.mock("@/lib/auth/current-user", () => ({ resolveSession: mocks.resolveSession }));
vi.mock("@/lib/auth/session", async () => ({
  ...(await vi.importActual<object>("@/lib/auth/session-cookie")),
  refreshSession: mocks.refreshSession,
}));

import { accepted, apiHandler, created, messageValues, noContent } from "./api-handler";
import { LockedError } from "./errors";

const now = () => Math.floor(Date.now() / 1000);
function session(ageSeconds: number, role: UserRole = UserRole.MEMBER) {
  return {
    user: { id: 5, fullName: "U", email: "u@test.local", role, preferredLanguage: "en" },
    claims: { userId: 5, role, issuedAt: now() - ageSeconds },
  };
}
const ctx = { params: Promise.resolve({}) };
function req(method = "GET", init: { headers?: Record<string, string>; body?: unknown } = {}) {
  return new NextRequest("http://localhost:3000/api/x", {
    method,
    headers: { host: "localhost:3000", ...init.headers },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

beforeEach(() => {
  mocks.resolveSession.mockReset();
  mocks.refreshSession.mockClear();
});

describe("apiHandler: auth and roles", () => {
  it("returns 401 UNAUTHENTICATED without a session", async () => {
    mocks.resolveSession.mockResolvedValue(null);
    const res = await apiHandler({}, async () => ({ ok: true }))(req(), ctx);
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ statusCode: 401, error: "UNAUTHENTICATED" });
  });

  it("returns 403 FORBIDDEN for the wrong role and runs for the right one", async () => {
    mocks.resolveSession.mockResolvedValue(session(0, UserRole.MEMBER));
    const handler = apiHandler({ roles: [UserRole.LIBRARIAN, UserRole.ADMIN] }, async () => "ok");
    expect((await handler(req(), ctx)).status).toBe(403);
    mocks.resolveSession.mockResolvedValue(session(0, UserRole.ADMIN));
    expect((await handler(req(), ctx)).status).toBe(200);
  });

  it("lets public routes run without a session", async () => {
    mocks.resolveSession.mockResolvedValue(null);
    const res = await apiHandler({ auth: "public" }, async ({ user }) => ({ anonymous: user === null }))(req(), ctx);
    expect(await res.json()).toEqual({ anonymous: true });
  });
});

describe("apiHandler: CSRF", () => {
  it("rejects an authenticated POST without the CSRF header (403 CSRF_TOKEN_MISSING)", async () => {
    mocks.resolveSession.mockResolvedValue(session(0));
    const res = await apiHandler({}, async () => noContent())(req("POST", { body: {} }), ctx);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "CSRF_TOKEN_MISSING" });
  });

  it("accepts an authenticated POST with a matching token", async () => {
    mocks.resolveSession.mockResolvedValue(session(0));
    const res = await apiHandler({}, async () => noContent())(
      req("POST", { headers: { cookie: "lms_csrf=t1", "x-csrf-token": "t1" }, body: {} }),
      ctx,
    );
    expect(res.status).toBe(204);
  });
});

describe("apiHandler: sliding session (FR-03)", () => {
  it("re-issues the session when older than the refresh threshold", async () => {
    mocks.resolveSession.mockResolvedValue(session(SESSION_REFRESH_AFTER_SECONDS + 10));
    await apiHandler({}, async () => "ok")(req(), ctx);
    expect(mocks.refreshSession).toHaveBeenCalledWith(5, "MEMBER");
  });

  it("does not re-issue a fresh session", async () => {
    mocks.resolveSession.mockResolvedValue(session(30));
    await apiHandler({}, async () => "ok")(req(), ctx);
    expect(mocks.refreshSession).not.toHaveBeenCalled();
  });

  it("never re-issues for passive routes, however old the session", async () => {
    mocks.resolveSession.mockResolvedValue(session(SESSION_REFRESH_AFTER_SECONDS + 600));
    const res = await apiHandler({ passive: true }, async () => ({ n: 0 }))(req(), ctx);
    expect(res.status).toBe(200);
    expect(mocks.refreshSession).not.toHaveBeenCalled();
  });
});

describe("apiHandler: responses and errors", () => {
  it("serialises created/accepted/noContent and plain results", async () => {
    mocks.resolveSession.mockResolvedValue(null);
    const run = (fn: () => unknown) => apiHandler({ auth: "public" }, async () => fn())(req(), ctx);
    const c = await run(() => created({ id: 1 }));
    expect([c.status, await c.json()]).toEqual([201, { id: 1 }]);
    const a = await run(() => accepted());
    expect(a.status).toBe(202);
    expect((await run(() => noContent())).status).toBe(204);
  });

  it("returns 400 with translated validationErrors", async () => {
    mocks.resolveSession.mockResolvedValue(null);
    const res = await apiHandler({ auth: "public", body: z.object({ name: z.string({ error: "validation.required" }) }) }, async () => "ok")(
      req("POST", { body: {}, headers: { "accept-language": "en" } }),
      ctx,
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body).toMatchObject({ statusCode: 400, error: "VALIDATION_ERROR" });
    expect(body.validationErrors).toEqual([{ field: "name", message: expect.any(String) }]);
    expect(body.validationErrors[0].message).not.toContain("validation.");
  });

  it("formats lockedUntil for humans in the request locale while keeping the raw ISO in details", async () => {
    mocks.resolveSession.mockResolvedValue(null);
    const iso = "2026-12-10T10:15:00.000Z";
    const handler = apiHandler({ auth: "public" }, async () => {
      throw new LockedError("ACCOUNT_LOCKED", { lockedUntil: iso });
    });
    const en = await (await handler(req("GET", { headers: { "accept-language": "en" } }), ctx)).json();
    expect(en.statusCode).toBe(423);
    expect(en.details).toEqual({ lockedUntil: iso });
    expect(en.message).not.toContain("T10:15");
    expect(en.message).toContain("12:15"); // Africa/Cairo is UTC+2 in December
    const ar = await (await handler(req("GET", { headers: { "accept-language": "ar" } }), ctx)).json();
    expect(ar.message).not.toBe(en.message);
    expect(ar.message).not.toContain(iso);
  });

  it("hides unexpected errors behind a generic 500", async () => {
    mocks.resolveSession.mockResolvedValue(null);
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const res = await apiHandler({ auth: "public" }, async () => {
      throw new Error("select * from secrets");
    })(req(), ctx);
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secrets");
  });
});

describe("messageValues", () => {
  it("formats only ISO date-times and passes other values through", () => {
    const out = messageValues({ lockedUntil: "2026-12-10T10:15:00Z", name: "x", n: 3, nested: { a: 1 } }, "en");
    expect(out?.name).toBe("x");
    expect(out?.n).toBe(3);
    expect(out?.lockedUntil).not.toContain("T");
    expect(out).not.toHaveProperty("nested");
    expect(messageValues(undefined, "en")).toBeUndefined();
  });
});
