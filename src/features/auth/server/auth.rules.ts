import { UserStatus } from "@/enums";

/** FR-06 / D-31: 5 consecutive failures lock the account for 15 minutes. */
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_DURATION_MINUTES = 15;
/** FR-04 / D-08: password reset link lifetime. */
export const RESET_TOKEN_TTL_MINUTES = 60;

const MINUTE_MS = 60_000;

export function addMinutes(from: Date, minutes: number): Date {
  return new Date(from.getTime() + minutes * MINUTE_MS);
}

/** True while `lockedUntil` is in the future. */
export function isLocked(lockedUntil: Date | null, now: Date): boolean {
  return lockedUntil !== null && lockedUntil.getTime() > now.getTime();
}

export interface FailureState {
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  /** True when this failure applied the lock (the 5th consecutive failure). */
  locked: boolean;
}

/**
 * State after one more wrong password. On reaching the limit the lock is applied and the counter
 * resets to 0, so the user gets a fresh set of attempts once the lock expires (D-31).
 */
export function registerFailure(currentAttempts: number, now: Date): FailureState {
  const attempts = currentAttempts + 1;
  if (attempts >= MAX_FAILED_ATTEMPTS) {
    return { failedLoginAttempts: 0, lockedUntil: addMinutes(now, LOCK_DURATION_MINUTES), locked: true };
  }
  return { failedLoginAttempts: attempts, lockedUntil: null, locked: false };
}

const BLOCKED_STATUS_CODES = {
  [UserStatus.PENDING]: "ACCOUNT_PENDING",
  [UserStatus.SUSPENDED]: "ACCOUNT_SUSPENDED",
  [UserStatus.DEACTIVATED]: "ACCOUNT_DEACTIVATED",
} as const;

/** Error code explaining why a non-ACTIVE account cannot sign in (UC-01 3b), or null if it can. */
export function blockedStatusCode(status: UserStatus): string | null {
  return status === UserStatus.ACTIVE ? null : BLOCKED_STATUS_CODES[status];
}
