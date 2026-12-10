import "server-only";
import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/config/env";
import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/auth/session";
import { ForbiddenError } from "./errors";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(/;\s*/)) {
    const index = part.indexOf("=");
    if (index > 0 && part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return undefined;
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-browser clients (tests, curl) send no Origin; cookies still require SameSite=Lax
  try {
    const originUrl = new URL(origin);
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    return originUrl.host === host || originUrl.origin === new URL(env.appUrl).origin;
  } catch {
    return false;
  }
}

/**
 * Anti-forgery checks for state-changing requests (NFR-06, D-30):
 *  - authenticated requests: double-submit token (`lms_csrf` cookie must equal `X-CSRF-Token`);
 *  - all mutating requests: Origin must match this site.
 */
export function assertCsrf(request: Request, authenticated: boolean): void {
  if (SAFE_METHODS.has(request.method)) return;
  if (!sameOrigin(request)) throw new ForbiddenError("CSRF_ORIGIN_MISMATCH");
  if (!authenticated) return;
  const cookie = readCookie(request, CSRF_COOKIE);
  const header = request.headers.get(CSRF_HEADER);
  if (!cookie || !header) throw new ForbiddenError("CSRF_TOKEN_MISSING");
  const a = Buffer.from(cookie);
  const b = Buffer.from(header);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new ForbiddenError("CSRF_TOKEN_INVALID");
}
