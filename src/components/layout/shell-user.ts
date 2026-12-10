import type { Language, UserRole } from "@/enums";

/** The signed-in user as the shell needs it (serialisable, passed from server layouts). */
export interface ShellUser {
  fullName: string;
  email: string;
  role: UserRole;
  preferredLanguage: Language;
}
