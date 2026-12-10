import { describe, expect, it } from "vitest";
import { UserStatus } from "@/enums";
import {
  addMinutes,
  blockedStatusCode,
  isLocked,
  LOCK_DURATION_MINUTES,
  MAX_FAILED_ATTEMPTS,
  registerFailure,
} from "./auth.rules";

const now = new Date("2026-12-10T10:00:00.000Z");

describe("registerFailure", () => {
  it("counts failures below the limit without locking", () => {
    for (let attempts = 0; attempts < MAX_FAILED_ATTEMPTS - 1; attempts++) {
      expect(registerFailure(attempts, now)).toEqual({
        failedLoginAttempts: attempts + 1,
        lockedUntil: null,
        locked: false,
      });
    }
  });

  it("locks for 15 minutes on the 5th failure and resets the counter (D-31)", () => {
    const state = registerFailure(MAX_FAILED_ATTEMPTS - 1, now);
    expect(state.locked).toBe(true);
    expect(state.failedLoginAttempts).toBe(0);
    expect(state.lockedUntil).toEqual(addMinutes(now, LOCK_DURATION_MINUTES));
    expect(state.lockedUntil?.toISOString()).toBe("2026-12-10T10:15:00.000Z");
  });
});

describe("isLocked", () => {
  it("is locked only while lockedUntil is in the future", () => {
    expect(isLocked(null, now)).toBe(false);
    expect(isLocked(addMinutes(now, 1), now)).toBe(true);
    expect(isLocked(now, now)).toBe(false);
    expect(isLocked(addMinutes(now, -1), now)).toBe(false);
  });
});

describe("blockedStatusCode", () => {
  it("maps non-active statuses to their account codes (UC-01 3b)", () => {
    expect(blockedStatusCode(UserStatus.ACTIVE)).toBeNull();
    expect(blockedStatusCode(UserStatus.PENDING)).toBe("ACCOUNT_PENDING");
    expect(blockedStatusCode(UserStatus.SUSPENDED)).toBe("ACCOUNT_SUSPENDED");
    expect(blockedStatusCode(UserStatus.DEACTIVATED)).toBe("ACCOUNT_DEACTIVATED");
  });
});
