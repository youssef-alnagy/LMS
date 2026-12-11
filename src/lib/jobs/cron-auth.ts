import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/config/env";

const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * True when the request carries `Authorization: Bearer <CRON_SECRET>`. Always false when no secret
 * is configured. Both sides are hashed so the comparison is constant-time whatever their length.
 */
export function hasValidCronBearer(request: Request, secret: string = env.jobs.cronSecret): boolean {
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match?.[1]) return false;
  return timingSafeEqual(digest(match[1]), digest(secret));
}
