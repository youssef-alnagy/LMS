import "server-only";
import { redirect } from "next/navigation";
import { UserRole } from "@/enums";
import { getCurrentUser, type CurrentUser } from "./current-user";

/** Home page of each role after login. */
export function homePathFor(role: UserRole): string {
  if (role === UserRole.MEMBER) return "/my";
  return "/staff";
}

/**
 * Server-side page guard for protected layouts/pages. Unauthenticated → login (with return path);
 * wrong role → the user's own home. The API remains the real enforcement point (NFR-05).
 */
export async function requirePageUser(
  locale: string,
  roles?: readonly UserRole[],
  returnTo?: string,
): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    const next = returnTo ? `?next=${encodeURIComponent(returnTo)}` : "";
    redirect(`/${locale}/login${next}`);
  }
  if (roles && !roles.includes(user.role)) redirect(`/${locale}${homePathFor(user.role)}`);
  return user;
}
