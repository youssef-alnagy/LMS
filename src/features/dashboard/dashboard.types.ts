import type { LoanDto } from "@/features/loans/loans.types";
import type { ReservationDto } from "@/features/reservations/reservations.types";
import type { UserProfile } from "@/features/users/users.types";

/** GET /api/dashboard/staff ("today" = library-timezone calendar day). */
export interface StaffDashboard {
  today: { issued: number; returned: number };
  overdueCount: number;
  overdueLoans: LoanDto[];
  pendingMembers: UserProfile[];
  pendingMembersCount: number;
  readyReservationsCount: number;
}

/** GET /api/dashboard/member */
export interface MemberDashboard {
  currentLoans: LoanDto[];
  reservations: ReservationDto[];
  unpaidFinesTotal: string;
  unreadNotifications: number;
}
