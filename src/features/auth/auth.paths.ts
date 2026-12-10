import { UserRole } from "@/enums";

/** Home page of each role after login (client-safe). */
export function homePathFor(role: UserRole): string {
  return role === UserRole.MEMBER ? "/my" : "/staff";
}

/** Path prefixes that require a session (checked coarsely in proxy.ts, enforced in layouts and the API). */
export const PROTECTED_PREFIXES = ["/my", "/staff", "/admin", "/profile"] as const;

/** Only same-site relative paths are accepted as a post-login return target. */
export function safeReturnPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  return value;
}
