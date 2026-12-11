import type { Language, UserRole, UserStatus } from "@/enums";

export interface UserSummary {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
}

export interface UserProfile extends UserSummary {
  phone: string | null;
  preferredLanguage: Language;
  createdAt: string;
}

/** Admin view of any account (GET /api/users/:id): the profile plus when it last changed. */
export interface UserDetails extends UserProfile {
  updatedAt: string;
}
