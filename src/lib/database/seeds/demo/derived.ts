/**
 * Rows that follow from the loans, fines and reservations instead of being stored in seeds/data:
 * each book's available copies, the members' notifications and the audit log. Each is dated with
 * the event it records, in the texts and shapes the services write.
 */
import { AuditAction, FineStatus, NotificationType, ReservationStatus, UserRole } from "@/enums";
import { AuditLog } from "@/features/audit-log/server/audit-log.entity";
import { Book } from "@/features/books/server/book.entity";
import { Notification } from "@/features/notifications/server/notification.entity";
import {
  type NotificationParams,
  renderNotificationMessage,
} from "@/features/notifications/server/notifications.service";
import type { User } from "@/features/users/server/user.entity";
import { addDays, daysBetween } from "@/lib/dates";
import { at, type CirculationContext, holdExpiry } from "./helpers";
import type { PlannedLoan } from "./loans";
import type { PlannedReservation } from "./reservations";

/**
 * Each loan still out and each READY hold takes a copy off the shelf. Throws when a book would go
 * below zero, or a PENDING reservation waits for a book that still has a copy.
 */
export function planAvailableCopies(
  ctx: CirculationContext,
  loans: PlannedLoan[],
  reservations: PlannedReservation[],
): Map<number, number> {
  const available = new Map(ctx.books().map((b) => [b.id, b.availableCopies]));
  const take = (book: Book, what: string) => {
    const left = (available.get(book.id) ?? 0) - 1;
    if (left < 0) throw new Error(`${what}: no copy of ${book.isbn} left`);
    available.set(book.id, left);
  };
  for (const l of loans) if (!l.returnDate) take(l.book, `Loan ${l.seed.key}`);
  for (const r of reservations) {
    if (r.seed.status === ReservationStatus.READY) take(r.book, `Reservation ${r.seed.key}`);
  }
  for (const r of reservations) {
    if (r.seed.status === ReservationStatus.PENDING && available.get(r.book.id) !== 0)
      throw new Error(`Reservation ${r.seed.key}: PENDING on a book with a copy available`);
  }
  return available;
}

export async function updateAvailableCopies(
  ctx: CirculationContext,
  available: Map<number, number>,
): Promise<void> {
  for (const [id, availableCopies] of available) {
    await ctx.manager.getRepository(Book).update({ id }, { availableCopies });
  }
}

const LOAN_LINK = "/my/loans";
const FINE_LINK = "/my/fines";
const RESERVATION_LINK = "/my/reservations";

/** What the services and the daily job would have sent each member, oldest first. */
export async function insertNotifications(
  ctx: CirculationContext,
  loans: PlannedLoan[],
  reservations: PlannedReservation[],
): Promise<number> {
  const rows: Partial<Notification>[] = [];
  const notify = (
    to: User,
    type: NotificationType,
    params: NotificationParams,
    link: string,
    createdAt: Date,
  ) =>
    rows.push({
      userId: to.id,
      type,
      message: renderNotificationMessage(type, params, to.preferredLanguage),
      link,
      isRead: daysBetween(createdAt.toISOString().slice(0, 10), ctx.today) > 2,
      createdAt,
    });

  for (const l of loans) {
    const title = l.book.title;
    const issued = { title, dueDate: l.originalDueDate };
    notify(l.member, NotificationType.LOAN_ISSUED, issued, LOAN_LINK, at(l.issueDate, 10));
    const due = { title, dueDate: l.dueDate };
    if (l.dueReminderSentAt)
      notify(l.member, NotificationType.LOAN_DUE_SOON, due, LOAN_LINK, l.dueReminderSentAt);
    if (l.overdueNotifiedAt)
      notify(l.member, NotificationType.LOAN_OVERDUE, due, LOAN_LINK, l.overdueNotifiedAt);
    if (l.fineAmount && l.returnDate) {
      const fine = { title, amount: l.fineAmount, days: l.daysLate };
      notify(l.member, NotificationType.FINE_CREATED, fine, FINE_LINK, at(l.returnDate, 12));
    }
  }
  for (const r of reservations) {
    if (r.seed.status !== ReservationStatus.READY || !r.heldDate) continue;
    const heldAt = at(r.heldDate, 12);
    const params = { title: r.book.title, expiresAt: holdExpiry(ctx, heldAt) };
    notify(r.member, NotificationType.RESERVATION_READY, params, RESERVATION_LINK, heldAt);
  }
  rows.sort((a, b) => (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime());
  await ctx.manager.getRepository(Notification).insert(rows);
  return rows.length;
}

/** The audit entries the services would have written, oldest first. */
export async function insertAudit(
  ctx: CirculationContext,
  written: {
    loans: PlannedLoan[];
    loanIds: Map<string, number>;
    fineIds: Map<string, number>;
    reservations: PlannedReservation[];
    reservationIds: Map<string, number>;
    admin: User;
    historyStart: string;
  },
): Promise<number> {
  const { loans, loanIds, fineIds, reservations, reservationIds, admin } = written;
  const rows: Partial<AuditLog>[] = [];
  const fromReservation = new Map(
    reservations
      .filter((r) => r.seed.loanKey)
      .map((r) => [r.seed.loanKey as string, reservationIds.get(r.seed.key) ?? null]),
  );

  // Mona was a member before the admin made her a librarian, at the start of the demo history.
  const mona = await ctx.user("mona.elsayed@library.local");
  rows.push({
    action: AuditAction.ROLE_CHANGED,
    actorId: admin.id,
    entityType: "user",
    entityId: mona.id,
    details: { from: UserRole.MEMBER, to: UserRole.LIBRARIAN },
    createdAt: at(written.historyStart, 10),
  });
  for (const l of loans) {
    const entityId = loanIds.get(l.seed.key) as number;
    const ids = { memberId: l.member.id, bookId: l.book.id };
    const loanRow = { actorId: l.issuer.id, entityType: "loan", entityId };
    rows.push({
      ...loanRow,
      action: AuditAction.LOAN_ISSUED,
      details: {
        ...ids,
        dueDate: l.originalDueDate,
        fromReservation: fromReservation.get(l.seed.key) ?? null,
      },
      createdAt: at(l.issueDate, 10),
    });
    if (!l.returnDate) continue;
    rows.push({
      ...loanRow,
      action: AuditAction.LOAN_RETURNED,
      details: { ...ids, daysLate: l.daysLate, fine: l.fineAmount },
      createdAt: at(l.returnDate, 12),
    });
    const fineId = fineIds.get(l.seed.key);
    if (l.fine?.status === FineStatus.WAIVED && fineId !== undefined) {
      rows.push({
        action: AuditAction.FINE_WAIVED,
        actorId: admin.id,
        entityType: "fine",
        entityId: fineId,
        details: { reason: l.fine.reason ?? null, amount: l.fineAmount },
        createdAt: at(addDays(l.returnDate, 1), 11),
      });
    }
  }
  rows.sort((a, b) => (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime());
  const repo = ctx.manager.getRepository(AuditLog);
  await repo.save(repo.create(rows));
  return rows.length;
}
