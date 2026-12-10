import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { env } from "@/lib/config/env";
import type { UserRole } from "@/enums";
import { SESSION_TTL_SECONDS, signSession } from "./jwt";
import { CSRF_COOKIE, SESSION_COOKIE } from "./session-cookie";

export { CSRF_COOKIE, CSRF_HEADER, SESSION_COOKIE } from "./session-cookie";

const baseCookie = {
  path: "/",
  sameSite: "lax" as const,
  secure: env.isProduction && env.appUrl.startsWith("https"),
};

/** Issues (or re-issues) the HttpOnly session cookie and the readable CSRF cookie. */
export async function startSession(userId: number, role: UserRole): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, await signSession(userId, role), {
    ...baseCookie,
    httpOnly: true,
    maxAge: SESSION_TTL_SECONDS,
  });
  if (!store.get(CSRF_COOKIE)) {
    store.set(CSRF_COOKIE, randomBytes(24).toString("base64url"), { ...baseCookie, httpOnly: false });
  }
}

/** Sliding expiry: re-sign the session cookie (FR-03). */
export async function refreshSession(userId: number, role: UserRole): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, await signSession(userId, role), {
    ...baseCookie,
    httpOnly: true,
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.delete(CSRF_COOKIE);
}

export async function readSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}
