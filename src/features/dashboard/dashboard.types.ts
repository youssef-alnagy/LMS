import type { AuditAction } from "@/enums";
import type { LoanDto } from "@/features/loans/loans.types";
import type { ReservationDto } from "@/features/reservations/reservations.types";
import type { UserProfile } from "@/features/users/users.types";

/** One line of "Recent activity": built from an audit entry, with the names the line needs. */
export interface ActivityItem {
  id: number;
  action: AuditAction;
  createdAt: string;
  actor: { id: number; fullName: string };
  /** Loan events. */
  book: { id: number; title: string } | null;
  /** Loan events, a waived fine (its member) or a role change (the user). */
  member: { id: number; fullName: string } | null;
}

/** ADMIN only: the size of the library and its active staff accounts at a glance. */
export interface LibrarySummary {
  titles: number;
  copiesTotal: number;
  copiesAvailable: number;
  activeMembers: number;
  activeLibrarians: number;
  activeAdmins: number;
}

/** GET /api/dashboard/staff ("today" = library-timezone calendar day). */
export interface StaffDashboard {
  today: { issued: number; returned: number };
  /** Loans currently out (ACTIVE + OVERDUE). */
  activeLoansCount: number;
  overdueCount: number;
  overdueLoans: LoanDto[];
  pendingMembers: UserProfile[];
  pendingMembersCount: number;
  readyReservationsCount: number;
  /** READY holds waiting at the desk, soonest expiry first (≤10). */
  readyReservations: ReservationDto[];
  unpaidFines: { total: string; count: number };
  /** Newest first (≤8). Librarians see circulation events only; admins see every audited action. */
  recentActivity: ActivityItem[];
  /** Present for ADMIN only. */
  library?: LibrarySummary;
}

/** GET /api/dashboard/member */
export interface MemberDashboard {
  currentLoans: LoanDto[];
  reservations: ReservationDto[];
  unpaidFinesTotal: string;
  unreadNotifications: number;
}
