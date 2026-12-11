import "server-only";
import { finesService } from "@/features/fines/server/fines.service";
import { loansService } from "@/features/loans/server/loans.service";
import { membersService } from "@/features/members/server/members.service";
import { notificationsService } from "@/features/notifications/server/notifications.service";
import { reservationsService } from "@/features/reservations/server/reservations.service";
import { libraryToday } from "@/lib/clock";
import { getDataSource } from "@/lib/database/database";
import type { MemberDashboard, StaffDashboard } from "../dashboard.types";

/** Longest list shown on the staff dashboard (API_DESIGN §14). */
export const DASHBOARD_LIST_LIMIT = 10;

/** Read-only aggregates for the two dashboards (SRS §3.3.1); the rules stay in the feature services. */
export const dashboardService = {
  /** Librarian / Admin: today's desk activity (library-timezone day), overdue loans, pending approvals, holds. */
  async staff(): Promise<StaffDashboard> {
    const today = libraryToday();
    const [activity, overdue, pending, readyReservationsCount] = await Promise.all([
      loansService.activityOn(today),
      loansService.overdueSummary(today, DASHBOARD_LIST_LIMIT),
      membersService.pendingSummary(DASHBOARD_LIST_LIMIT),
      reservationsService.countReady(),
    ]);
    return {
      today: activity,
      overdueCount: overdue.count,
      overdueLoans: overdue.loans,
      pendingMembers: pending.members,
      pendingMembersCount: pending.count,
      readyReservationsCount,
    };
  },

  /** A member's own overview. Every query is scoped to `memberId` (the caller). */
  async member(memberId: number): Promise<MemberDashboard> {
    const manager = (await getDataSource()).manager;
    const [currentLoans, reservations, unpaidFinesTotal, unreadNotifications] = await Promise.all([
      loansService.openForMember(memberId),
      reservationsService.openForMember(memberId),
      finesService.unpaidTotal(manager, memberId),
      notificationsService.unreadCount(memberId),
    ]);
    return { currentLoans, reservations, unpaidFinesTotal, unreadNotifications };
  },
};
