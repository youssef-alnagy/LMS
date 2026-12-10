// @vitest-environment node
import { SignJWT } from "jose";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UserRole } from "@/enums";
import { env } from "@/lib/config/env";
import { SESSION_TTL_SECONDS, signSession, verifySession } from "./jwt";

afterEach(() => vi.useRealTimers());

describe("session JWT", () => {
  it("round-trips user id, role and issue time", async () => {
    const claims = await verifySession(await signSession(42, UserRole.LIBRARIAN));
    expect(claims).toMatchObject({ userId: 42, role: "LIBRARIAN" });
    expect(claims?.issuedAt).toBeGreaterThan(0);
  });

  it("returns null for a missing, malformed or wrongly signed token", async () => {
    expect(await verifySession(undefined)).toBeNull();
    expect(await verifySession("not-a-jwt")).toBeNull();
    const forged = await new SignJWT({ role: "ADMIN" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("1")
      .setIssuedAt()
      .setExpirationTime("20m")
      .sign(new TextEncoder().encode("another-secret-another-secret-123456"));
    expect(await verifySession(forged)).toBeNull();
  });

  it("returns null once the 20 minute window has passed (FR-03)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T10:00:00Z"));
    const token = await signSession(7, UserRole.MEMBER);
    vi.setSystemTime(new Date(Date.now() + (SESSION_TTL_SECONDS - 5) * 1000));
    expect(await verifySession(token)).not.toBeNull();
    vi.setSystemTime(new Date(Date.now() + 10 * 1000));
    expect(await verifySession(token)).toBeNull();
  });

  it("rejects a token without a role or with a non-numeric subject", async () => {
    const key = new TextEncoder().encode(env.jwtSecret);
    const noRole = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject("1").setIssuedAt().setExpirationTime("5m").sign(key);
    const badSub = await new SignJWT({ role: "MEMBER" }).setProtectedHeader({ alg: "HS256" }).setSubject("abc").setIssuedAt().setExpirationTime("5m").sign(key);
    expect(await verifySession(noRole)).toBeNull();
    expect(await verifySession(badSub)).toBeNull();
  });
});
