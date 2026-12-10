import "server-only";
import { cache } from "react";
import { UserStatus, type UserRole } from "@/enums";
import { User } from "@/features/users/server/user.entity";
import { repo } from "@/lib/database/database";
import { verifySession, type SessionClaims } from "./jwt";
import { readSessionToken } from "./session";

/** The authenticated user as seen by services. Role comes from the database, not the token. */
export interface CurrentUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  preferredLanguage: User["preferredLanguage"];
}

export interface ResolvedSession {
  user: CurrentUser;
  claims: SessionClaims;
}

/**
 * Verifies the session cookie and loads the user (one PK lookup). Returns null when there is
 * no valid session or the account is no longer ACTIVE (deactivation applies immediately).
 * Cached per request.
 */
export const resolveSession = cache(async (): Promise<ResolvedSession | null> => {
  const claims = await verifySession(await readSessionToken());
  if (!claims) return null;
  const users = await repo(User);
  const user = await users.findOneBy({ id: claims.userId });
  if (!user || user.status !== UserStatus.ACTIVE) return null;
  return {
    claims,
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      preferredLanguage: user.preferredLanguage,
    },
  };
});

export async function getCurrentUser(): Promise<CurrentUser | null> {
  return (await resolveSession())?.user ?? null;
}
