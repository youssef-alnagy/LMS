import "server-only";
import { jwtVerify, SignJWT } from "jose";
import { env } from "@/lib/config/env";
import type { UserRole } from "@/enums";

/** Session lifetime = inactivity timeout (FR-03). */
export const SESSION_TTL_SECONDS = 20 * 60;
/** Re-issue the token when it is older than this (sliding session). */
export const SESSION_REFRESH_AFTER_SECONDS = 5 * 60;

export interface SessionClaims {
  userId: number;
  role: UserRole;
  issuedAt: number;
}

const key = () => new TextEncoder().encode(env.jwtSecret);

export async function signSession(userId: number, role: UserRole): Promise<string> {
  return new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(key());
}

export async function verifySession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    const userId = Number(payload.sub);
    if (!Number.isInteger(userId) || typeof payload.role !== "string" || !payload.iat) return null;
    return { userId, role: payload.role as UserRole, issuedAt: payload.iat };
  } catch {
    return null;
  }
}
