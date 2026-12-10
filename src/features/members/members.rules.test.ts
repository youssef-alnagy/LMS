import { describe, expect, it } from "vitest";
import { UserStatus } from "@/enums";
import { allowedMemberStatuses, canChangeMemberStatus, cancelsReservations } from "./members.rules";

describe("member status transitions", () => {
  it("follows the state machine", () => {
    expect(canChangeMemberStatus(UserStatus.PENDING, UserStatus.ACTIVE)).toBe(true);
    expect(canChangeMemberStatus(UserStatus.PENDING, UserStatus.SUSPENDED)).toBe(false);
    expect(canChangeMemberStatus(UserStatus.ACTIVE, UserStatus.SUSPENDED)).toBe(true);
    expect(canChangeMemberStatus(UserStatus.ACTIVE, UserStatus.ACTIVE)).toBe(false);
    expect(canChangeMemberStatus(UserStatus.SUSPENDED, UserStatus.ACTIVE)).toBe(true);
    expect(canChangeMemberStatus(UserStatus.DEACTIVATED, UserStatus.ACTIVE)).toBe(true);
    expect(canChangeMemberStatus(UserStatus.DEACTIVATED, UserStatus.SUSPENDED)).toBe(false);
    expect(canChangeMemberStatus(UserStatus.ACTIVE, UserStatus.PENDING)).toBe(false);
  });

  it("lists allowed targets and reservation side effects", () => {
    expect(allowedMemberStatuses(UserStatus.PENDING)).toEqual([UserStatus.ACTIVE, UserStatus.DEACTIVATED]);
    expect(cancelsReservations(UserStatus.SUSPENDED)).toBe(true);
    expect(cancelsReservations(UserStatus.DEACTIVATED)).toBe(true);
    expect(cancelsReservations(UserStatus.ACTIVE)).toBe(false);
  });
});
