import type { UserStatus } from "@/enums";

export interface RegisterResponse {
  status: typeof UserStatus.PENDING;
}

/** `details` of a 423 ACCOUNT_LOCKED error. */
export interface AccountLockedDetails {
  lockedUntil: string;
}

/** POST /api/users/:id/password-reset-link: locale path of the one-time reset page and its expiry. */
export interface ResetLinkResponse {
  /** e.g. `/en/reset-password?token=…`; the client prefixes its own origin. */
  path: string;
  expiresAt: string;
}
