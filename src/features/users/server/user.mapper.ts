import type { UserProfile } from "../users.types";
import type { User } from "./user.entity";

/** Entity → wire type. Never exposes the password hash or lockout internals. */
export function toUserProfile(user: User): UserProfile {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    status: user.status,
    phone: user.phone,
    preferredLanguage: user.preferredLanguage,
    createdAt: user.createdAt.toISOString(),
  };
}
