import "server-only";
import { In } from "typeorm";
import { AuditAction, UserRole } from "@/enums";
import { auditLogService } from "@/features/audit-log/server/audit-log.service";
import { Book } from "@/features/books/server/book.entity";
import { booksService } from "@/features/books/server/books.service";
import { Fine } from "@/features/fines/server/fine.entity";
import { finesService } from "@/features/fines/server/fines.service";
import { loansService } from "@/features/loans/server/loans.service";
import { membersService } from "@/features/members/server/members.service";
import { notificationsService } from "@/features/notifications/server/notifications.service";
import { reservationsService } from "@/features/reservations/server/reservations.service";
import { User } from "@/features/users/server/user.entity";
import { usersService } from "@/features/users/server/users.service";
import { libraryToday } from "@/lib/clock";
import { getDataSource } from "@/lib/database/database";
import type { ActivityItem, LibrarySummary, MemberDashboard, StaffDashboard } from "../dashboard.types";

/** Longest list shown on the staff dashboard (API_DESIGN §14). */
export const DASHBOARD_LIST_LIMIT = 10;
/** Rows in "Recent activity". */
export const ACTIVITY_LIMIT = 8;

const CIRCULATION_ACTIONS = [AuditAction.LOAN_ISSUED, AuditAction.LOAN_RETURNED] as const;

const asId = (value: unknown): number | null => (typeof value === "number" && Number.isInteger(value) ? value : null);

/** Audit entries with the actor, book and member names resolved (3 small id lookups, no N+1). */
async function recentActivity(role: UserRole): Promise<ActivityItem[]> {
  const actions = role === UserRole.ADMIN ? Object.values(AuditAction) : CIRCULATION_ACTIONS;
  const entries = await auditLogService.recent(actions, ACTIVITY_LIMIT);
  if (entries.length === 0) return [];

  const manager = (await getDataSource()).manager;
  const fineIds = entries.filter((e) => e.action === AuditAction.FINE_WAIVED && e.entityId !== null).map((e) => e.entityId as number);
  const fineMembers = new Map<number, number>();
  if (fineIds.length > 0) {
    const fines = await manager.getRepository(Fine).find({ where: { id: In(fineIds) }, select: { id: true, memberId: true } });
    for (const fine of fines) fineMembers.set(fine.id, fine.memberId);
  }
  const memberIdOf = (entry: (typeof entries)[number]): number | null => {
    if (entry.action === AuditAction.FINE_WAIVED) return entry.entityId === null ? null : (fineMembers.get(entry.entityId) ?? null);
    if (entry.action === AuditAction.ROLE_CHANGED) return entry.entityId;
    return asId(entry.details?.memberId);
  };
  const bookIdOf = (entry: (typeof entries)[number]): number | null =>
    CIRCULATION_ACTIONS.includes(entry.action as (typeof CIRCULATION_ACTIONS)[number]) ? asId(entry.details?.bookId) : null;

  const userIds = [...new Set(entries.flatMap((e) => [e.actorId, memberIdOf(e)]).filter((id): id is number => id !== null))];
  const bookIds = [...new Set(entries.map(bookIdOf).filter((id): id is number => id !== null))];
  const [users, books] = await Promise.all([
    manager.getRepository(User).find({ where: { id: In(userIds) }, select: { id: true, fullName: true } }),
    bookIds.length > 0 ? manager.getRepository(Book).find({ where: { id: In(bookIds) }, select: { id: true, title: true } }) : [],
  ]);
  const userById = new Map(users.map((u) => [u.id, u]));
  const bookById = new Map(books.map((b) => [b.id, b]));

  return entries.map((entry) => {
    const actor = userById.get(entry.actorId);
    const memberId = memberIdOf(entry);
    const member = memberId === null ? undefined : userById.get(memberId);
    const bookId = bookIdOf(entry);
    const book = bookId === null ? undefined : bookById.get(bookId);
    return {
      id: entry.id,
      action: entry.action,
      createdAt: entry.createdAt,
      actor: { id: entry.actorId, fullName: actor?.fullName ?? "" },
      book: book ? { id: book.id, title: book.title } : null,
      member: member ? { id: member.id, fullName: member.fullName } : null,
    };
  });
}

/** Read-only aggregates for the two dashboards (SRS §3.3.1); the rules stay in the feature services. */
export const dashboardService = {
  /**
   * Librarian / Admin: loans, holds, approvals, fines and recent activity. The role only decides what is
   * left out: admins also get the library summary and every audited action; librarians get neither.
   */
  async staff(role: UserRole): Promise<StaffDashboard> {
    const today = libraryToday();
    const isAdmin = role === UserRole.ADMIN;
    const [activity, activeLoansCount, overdue, pending, readyReservationsCount, readyReservations, unpaidFines, recent, library] =
      await Promise.all([
        loansService.activityOn(today),
        loansService.activeCount(),
        loansService.overdueSummary(today, DASHBOARD_LIST_LIMIT),
        membersService.pendingSummary(DASHBOARD_LIST_LIMIT),
        reservationsService.countReady(),
        reservationsService.readySummary(DASHBOARD_LIST_LIMIT),
        finesService.unpaidSummary(),
        recentActivity(role),
        isAdmin ? this.librarySummary() : Promise.resolve(undefined),
      ]);
    return {
      today: activity,
      activeLoansCount,
      overdueCount: overdue.count,
      overdueLoans: overdue.loans,
      pendingMembers: pending.members,
      pendingMembersCount: pending.count,
      readyReservationsCount,
      readyReservations,
      unpaidFines,
      recentActivity: recent,
      ...(library ? { library } : {}),
    };
  },

  async librarySummary(): Promise<LibrarySummary> {
    const [books, activeMembers, staff] = await Promise.all([
      booksService.totals(),
      membersService.activeCount(),
      usersService.activeStaffCounts(),
    ]);
    return { ...books, activeMembers, activeLibrarians: staff.librarians, activeAdmins: staff.admins };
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
