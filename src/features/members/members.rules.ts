import { UserStatus } from "@/enums";

/**
 * Member status transitions (DATABASE_DESIGN §5, D-39). PENDING → DEACTIVATED rejects a
 * registration; SUSPENDED → DEACTIVATED closes a suspended account.
 */
const MEMBER_TRANSITIONS: Record<UserStatus, readonly UserStatus[]> = {
  PENDING: [UserStatus.ACTIVE, UserStatus.DEACTIVATED],
  ACTIVE: [UserStatus.SUSPENDED, UserStatus.DEACTIVATED],
  SUSPENDED: [UserStatus.ACTIVE, UserStatus.DEACTIVATED],
  DEACTIVATED: [UserStatus.ACTIVE],
};

export function canChangeMemberStatus(from: UserStatus, to: UserStatus): boolean {
  return MEMBER_TRANSITIONS[from].includes(to);
}

export function allowedMemberStatuses(from: UserStatus): readonly UserStatus[] {
  return MEMBER_TRANSITIONS[from];
}

/** Suspending or deactivating cancels the member's open reservations (D-32). */
export function cancelsReservations(to: UserStatus): boolean {
  return to === UserStatus.SUSPENDED || to === UserStatus.DEACTIVATED;
}
