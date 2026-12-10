import "server-only";
import { redirect } from "next/navigation";
import type { UserRole } from "@/enums";
import { homePathFor } from "@/features/auth/auth.paths";
import { getCurrentUser, type CurrentUser } from "./current-user";

export { homePathFor };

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
