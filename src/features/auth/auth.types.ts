import type { UserStatus } from "@/enums";

export interface RegisterResponse {
  status: typeof UserStatus.PENDING;
}

/** `details` of a 423 ACCOUNT_LOCKED error. */
export interface AccountLockedDetails {
  lockedUntil: string;
}
