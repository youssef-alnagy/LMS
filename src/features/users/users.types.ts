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
