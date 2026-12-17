/**
 * Demo circulation data for `npm run db:seed -- --demo`, run after seed-demo.ts: loans, fines and
 * reservations from seeds/data (05-loans, 06-fines, 07-reservations), plus the notifications, audit
 * entries and available copies those rows imply.
 *
 * It is written only into a database that has no loans yet, so re-running never duplicates or
 * rewrites anything, and loans made in the app are never touched. Dates are relative to the
 * library's today, so a fresh demo database always has current, due-soon and overdue loans.
 *
 * Rows are written parents first, and their timestamps follow the same order: the demo users and
 * catalogue are dated DEMO_HISTORY_DAYS ago, then loans, then fines (on the return day), then
 * reservations (a FULFILLED one before the loan it became), then each book's available copies, then
 * notifications and audit entries.
 *
 * The rows follow the same rules as the services, and `planCirculation` checks them before anything
 * is written (validateDemoData has already checked that every reference exists):
 * - a loan's due date is issue date + loan period, plus one loan period per renewal (renewedDueDate);
 *   a renewed loan was not overdue and no other member was waiting for the book when it was renewed;
 * - when each loan was issued, the member was under the loan limit, had no unpaid fine, and the book
 *   had a copy free;
 * - a fine exists exactly for a RETURNED loan that came back late, with the amount returnLoan would
 *   charge (days late × daily rate, capped) and the reason in the member's language;
 * - every ACTIVE/OVERDUE loan and READY hold takes one copy out of `available_copies`, a PENDING
 *   reservation exists only for a book with no available copy, and a READY hold has not expired;
 * - notification texts use the app's templates in the recipient's language, and audit `details`
 *   have the shapes the services write.
 */
import { type DataSource, type EntityManager, In, MoreThan } from "typeorm";
import {
  AuditAction,
  FineStatus,
  LoanStatus,
  NotificationType,
  ReservationStatus,
  UserRole,
} from "@/enums";
import { AuditLog } from "@/features/audit-log/server/audit-log.entity";
import { Author } from "@/features/authors/server/author.entity";
import { Book } from "@/features/books/server/book.entity";
import { Category } from "@/features/categories/server/category.entity";
import { fineAmount, isChargeable } from "@/features/fines/fine.rules";
import { Fine } from "@/features/fines/server/fine.entity";
import {
  DUE_REMINDER_DAYS,
  dueDateFor,
  overdueDays,
  renewedDueDate,
} from "@/features/loans/loan.rules";
import { Loan } from "@/features/loans/server/loan.entity";
import { Notification } from "@/features/notifications/server/notification.entity";
import {
  type NotificationParams,
  renderNotificationMessage,
} from "@/features/notifications/server/notifications.service";
import { PolicySettings } from "@/features/policies/server/policy-settings.entity";
import { Reservation } from "@/features/reservations/server/reservation.entity";
import { User } from "@/features/users/server/user.entity";
import { libraryToday } from "@/lib/clock";
import { env } from "@/lib/config/env";
import { addDays, daysBetween } from "@/lib/dates";
import { serverTranslator } from "@/lib/http/translator";
import {
  AUTHORS,
  BOOKS,
  CATEGORIES,
  DEMO_HISTORY_DAYS,
  type DemoFine,
  type DemoLoan,
  type DemoReservation,
  FINES,
  LOANS,
  RESERVATIONS,
  USERS,
  validateDemoData,
} from "./seed-demo-data";

/** Mona started as a member and was promoted to librarian by the admin this many days ago. */
const MONA = "mona.elsayed@library.local";
const MONA_PROMOTED_DAYS_AGO = 80;

const LOAN_LINK = "/my/loans";
const FINE_LINK = "/my/fines";
const RESERVATION_LINK = "/my/reservations";

/**
 * Approximate instant of `hour`:00 on a library calendar date (the timezone offset is ignored), never
 * later than now, so nothing dated today is in the future.
 */
function at(date: string, hour: number): Date {
  const instant = new Date(`${date}T${String(hour).padStart(2, "0")}:00:00Z`);
  const now = new Date();
  return instant > now ? now : instant;
}

interface PlannedLoan {
  seed: DemoLoan;
  fine: DemoFine | undefined;
  book: Book;
  member: User;
  issuer: User;
  issueDate: string;
  dueDate: string;
  originalDueDate: string;
  returnDate: string | null;
  status: LoanStatus;
  dueReminderSentAt: Date | null;
  overdueNotifiedAt: Date | null;
  daysLate: number;
  fineAmount: string | null;
}

interface PlannedReservation {
  seed: DemoReservation;
  book: Book;
  member: User;
  reservedDate: string;
  heldDate: string | null;
}

/** Resolves the seed rows against the database and checks them against the circulation rules. */
async function planCirculation(manager: EntityManager, today: string, policy: PolicySettings) {
  const users = manager.getRepository(User);
  const books = manager.getRepository(Book);
  const userCache = new Map<string, User>();
  const bookCache = new Map<string, Book>();
  const user = async (email: string) => {
    const row = userCache.get(email) ?? (await users.findOneBy({ email }));
    if (!row) throw new Error(`Circulation seed: user ${email} not found (run seed-demo first)`);
    userCache.set(email, row);
    return row;
  };
  const book = async (isbn: string) => {
    const row = bookCache.get(isbn) ?? (await books.findOneBy({ isbn }));
    if (!row) throw new Error(`Circulation seed: book ${isbn} not found (run seed-demo first)`);
    bookCache.set(isbn, row);
    return row;
  };
  const fines = new Map(FINES.map((f) => [f.loan, f]));
  const promoted = addDays(today, -MONA_PROMOTED_DAYS_AGO);
  const actingAsStaff = (email: string, date: string, label: string) => {
    if (email === MONA && daysBetween(promoted, date) < 0)
      throw new Error(`${label}: ${MONA} was not a librarian yet`);
  };

  const loans = new Map<string, PlannedLoan>();
  for (const seed of LOANS) {
    const member = await user(seed.member);
    const issuer = await user(seed.issuedBy);
    if (member.role !== UserRole.MEMBER)
      throw new Error(`Loan ${seed.key}: ${seed.member} is not a member`);
    if (issuer.role === UserRole.MEMBER)
      throw new Error(`Loan ${seed.key}: ${seed.issuedBy} is not staff`);
    const renewals = seed.renewals ?? 0;
    if (renewals > policy.maxRenewals)
      throw new Error(`Loan ${seed.key}: more renewals than the policy allows`);

    const issueDate = addDays(today, -seed.issuedDaysAgo);
    actingAsStaff(seed.issuedBy, issueDate, `Loan ${seed.key}`);
    const originalDueDate = dueDateFor(issueDate, policy.loanPeriodDays);
    let dueDate = originalDueDate;
    for (let i = 0; i < renewals; i++) dueDate = renewedDueDate(dueDate, policy.loanPeriodDays);
    const returnDate =
      seed.returnedDaysAgo === undefined ? null : addDays(today, -seed.returnedDaysAgo);
    if (returnDate && daysBetween(issueDate, returnDate) < 0)
      throw new Error(`Loan ${seed.key}: returned before issue`);

    const overdue = returnDate === null && daysBetween(dueDate, today) > 0;
    const status = returnDate
      ? LoanStatus.RETURNED
      : overdue
        ? LoanStatus.OVERDUE
        : LoanStatus.ACTIVE;
    const daysLate = returnDate ? overdueDays(dueDate, returnDate) : 0;
    const amount = fineAmount(daysLate, policy.dailyFineRate, policy.fineCap);
    const chargeable = returnDate !== null && isChargeable(amount);
    const fine = fines.get(seed.key);
    if (chargeable !== (fine !== undefined)) {
      throw new Error(
        `Loan ${seed.key}: 06-fines.json must have a fine exactly when the loan was returned late`,
      );
    }
    if (fine?.collectedBy && returnDate)
      actingAsStaff(fine.collectedBy, addDays(returnDate, 1), `Fine on ${seed.key}`);

    // The maintenance job sends the due-soon reminder from DUE_REMINDER_DAYS before the due date and
    // the overdue notice the day after it; mark what it would already have sent by today, never
    // before the loan itself (issued at 10:00).
    const reminderDate = addDays(dueDate, -DUE_REMINDER_DAYS);
    const stillOut = returnDate === null;
    const dueReminderSentAt =
      stillOut && daysBetween(reminderDate, today) >= 0
        ? daysBetween(issueDate, reminderDate) > 0
          ? at(reminderDate, 8)
          : at(issueDate, 11)
        : null;
    const overdueNotifiedAt = overdue ? at(addDays(dueDate, 1), 8) : null;

    loans.set(seed.key, {
      seed,
      fine,
      book: await book(seed.isbn),
      member,
      issuer,
      issueDate,
      dueDate,
      originalDueDate,
      returnDate,
      status,
      dueReminderSentAt,
      overdueNotifiedAt,
      daysLate,
      fineAmount: chargeable ? amount : null,
    });
  }
  const allLoans = [...loans.values()];
  const outOn = (l: PlannedLoan, date: string) =>
    daysBetween(l.issueDate, date) >= 0 && (!l.returnDate || daysBetween(date, l.returnDate) > 0);

  for (const loan of allLoans) {
    // checkIssue refuses a loan to a member with an unpaid fine...
    for (const fined of allLoans) {
      if (fined.fine?.status !== FineStatus.UNPAID || !fined.returnDate) continue;
      if (fined.member.id === loan.member.id && daysBetween(fined.returnDate, loan.issueDate) >= 0)
        throw new Error(`Loan ${loan.seed.key}: issued while ${fined.seed.key}'s fine was unpaid`);
    }
    // ...to a member already at the loan limit, and when no copy is free.
    const others = allLoans.filter((l) => l !== loan && outOn(l, loan.issueDate));
    if (others.filter((l) => l.member.id === loan.member.id).length >= policy.maxActiveLoans)
      throw new Error(`Loan ${loan.seed.key}: the member was at the loan limit`);
    if (others.some((l) => l.member.id === loan.member.id && l.book.id === loan.book.id))
      throw new Error(`Loan ${loan.seed.key}: the member already had this book on loan`);
    if (others.filter((l) => l.book.id === loan.book.id).length >= loan.book.totalCopies)
      throw new Error(`Loan ${loan.seed.key}: no copy of ${loan.book.isbn} was free`);
  }

  const reservations: PlannedReservation[] = [];
  for (const seed of RESERVATIONS) {
    const reservedDate = addDays(today, -seed.reservedDaysAgo);
    const heldDate = seed.heldDaysAgo === undefined ? null : addDays(today, -seed.heldDaysAgo);
    if (seed.loanKey) {
      const loan = loans.get(seed.loanKey);
      if (!loan || daysBetween(reservedDate, loan.issueDate) < 0)
        throw new Error(`Reservation ${seed.key}: made after the loan it became`);
    }
    // The maintenance job expires a READY hold reservationHoldDays after it was offered.
    if (heldDate) {
      const expired = daysBetween(addDays(heldDate, policy.reservationHoldDays), today) >= 0;
      if (expired !== (seed.status === ReservationStatus.EXPIRED))
        throw new Error(`Reservation ${seed.key}: READY holds are within, EXPIRED past, the hold`);
    }
    reservations.push({
      seed,
      book: await book(seed.isbn),
      member: await user(seed.member),
      reservedDate,
      heldDate,
    });
  }

  // Copies: each loan still out and each READY hold takes one; PENDING only when none is left.
  const taken = new Map<number, number>();
  const take = (bookId: number) => taken.set(bookId, (taken.get(bookId) ?? 0) + 1);
  for (const loan of allLoans) if (!loan.returnDate) take(loan.book.id);
  for (const r of reservations) if (r.seed.status === ReservationStatus.READY) take(r.book.id);
  const available = new Map<number, number>();
  for (const b of bookCache.values()) {
    const left = b.availableCopies - (taken.get(b.id) ?? 0);
    if (left < 0) throw new Error(`Book ${b.isbn}: more copies out than it has available`);
    available.set(b.id, left);
  }
  for (const r of reservations) {
    if (r.seed.status === ReservationStatus.PENDING && available.get(r.book.id) !== 0) {
      throw new Error(
        `Reservation ${r.seed.key}: PENDING on a book that still has a copy available`,
      );
    }
    const open =
      r.seed.status === ReservationStatus.PENDING || r.seed.status === ReservationStatus.READY;
    if (!open) continue;
    if (
      allLoans.some((l) => !l.returnDate && l.book.id === r.book.id && l.member.id === r.member.id)
    )
      throw new Error(`Reservation ${r.seed.key}: the member already has this book on loan`);
    // checkRenew refuses a renewal while another member waits for the book.
    for (const l of allLoans) {
      if (l.returnDate || !l.seed.renewals || l.book.id !== r.book.id) continue;
      if (l.member.id !== r.member.id && daysBetween(r.reservedDate, l.originalDueDate) >= 0)
        throw new Error(`Loan ${l.seed.key}: renewed while ${r.seed.key} was waiting for the book`);
    }
  }

  return {
    loans,
    reservations,
    available,
    admin: await user(env.seed.adminEmail.trim().toLowerCase()),
  };
}

/** Dates the demo users and catalogue at the start of the demo history, before any loan. */
async function backdateDemoRows(manager: EntityManager, start: Date): Promise<void> {
  const adminEmail = env.seed.adminEmail.trim().toLowerCase();
  const later = { createdAt: MoreThan(start) };
  const emails = [adminEmail, ...USERS.map((u) => u.email)];
  await manager.getRepository(User).update({ email: In(emails), ...later }, { createdAt: start });
  const categories = CATEGORIES.map((c) => c.name);
  await manager
    .getRepository(Category)
    .update({ name: In(categories), ...later }, { createdAt: start });
  const authors = Object.values(AUTHORS).map((a) => a.name);
  await manager.getRepository(Author).update({ name: In(authors), ...later }, { createdAt: start });
  const isbns = BOOKS.map((b) => b.isbn);
  await manager.getRepository(Book).update({ isbn: In(isbns), ...later }, { createdAt: start });
}

export async function seedCirculation(dataSource: DataSource): Promise<void> {
  validateDemoData();
  await dataSource.transaction(async (manager) => {
    if ((await manager.getRepository(Loan).count()) > 0) {
      console.log("Circulation demo data skipped: the database already has loans.");
      return;
    }
    const policy = await manager.getRepository(PolicySettings).findOneByOrFail({ id: 1 });
    const today = libraryToday();
    const { loans, reservations, available, admin } = await planCirculation(manager, today, policy);

    await backdateDemoRows(manager, at(addDays(today, -DEMO_HISTORY_DAYS), 8));

    const notifications: Partial<Notification>[] = [];
    const audit: Partial<AuditLog>[] = [];
    const notify = (
      to: User,
      type: NotificationType,
      params: NotificationParams,
      link: string,
      createdAt: Date,
    ) =>
      notifications.push({
        userId: to.id,
        type,
        message: renderNotificationMessage(type, params, to.preferredLanguage),
        link,
        isRead: daysBetween(createdAt.toISOString().slice(0, 10), today) > 2,
        createdAt,
      });

    // 1. Loans.
    const loanIds = new Map<string, number>();
    for (const loan of loans.values()) {
      const row = await manager.getRepository(Loan).save(
        manager.getRepository(Loan).create({
          bookId: loan.book.id,
          memberId: loan.member.id,
          issuedById: loan.issuer.id,
          issueDate: loan.issueDate,
          dueDate: loan.dueDate,
          returnDate: loan.returnDate,
          renewalCount: loan.seed.renewals ?? 0,
          status: loan.status,
          dueReminderSentAt: loan.dueReminderSentAt,
          overdueNotifiedAt: loan.overdueNotifiedAt,
          createdAt: at(loan.issueDate, 10),
        }),
      );
      loanIds.set(loan.seed.key, row.id);
    }

    // 2. Fines, on late returns.
    const fineIds = new Map<string, number>();
    for (const loan of loans.values()) {
      if (!loan.fine || !loan.fineAmount || !loan.returnDate) continue;
      const outcome = loan.fine;
      const settledAt = at(addDays(loan.returnDate, 1), 11);
      const collector = outcome.collectedBy
        ? await manager.getRepository(User).findOneByOrFail({ email: outcome.collectedBy })
        : null;
      const fine = await manager.getRepository(Fine).save(
        manager.getRepository(Fine).create({
          loanId: loanIds.get(loan.seed.key) as number,
          memberId: loan.member.id,
          amount: loan.fineAmount,
          reason: serverTranslator(loan.member.preferredLanguage)("notifications.fineReason", {
            days: loan.daysLate,
          }),
          status: outcome.status,
          paidAt: outcome.status === FineStatus.PAID ? settledAt : null,
          collectedById: collector?.id ?? null,
          waivedAt: outcome.status === FineStatus.WAIVED ? settledAt : null,
          waivedById: outcome.status === FineStatus.WAIVED ? admin.id : null,
          waiverReason: outcome.status === FineStatus.WAIVED ? (outcome.reason ?? null) : null,
          createdAt: at(loan.returnDate, 12),
        }),
      );
      fineIds.set(loan.seed.key, fine.id);
    }

    // 3. Reservations (a FULFILLED one points at the loan it became).
    const reservationIds = new Map<string, number>();
    for (const r of reservations) {
      const heldAt = r.heldDate ? at(r.heldDate, 12) : null;
      const expiresAt = heldAt
        ? new Date(heldAt.getTime() + policy.reservationHoldDays * 86_400_000)
        : null;
      const row = await manager.getRepository(Reservation).save(
        manager.getRepository(Reservation).create({
          bookId: r.book.id,
          memberId: r.member.id,
          reservedAt: at(r.reservedDate, 9),
          expiresAt,
          status: r.seed.status,
          loanId: r.seed.loanKey ? (loanIds.get(r.seed.loanKey) as number) : null,
        }),
      );
      reservationIds.set(r.seed.key, row.id);
    }
    const fromReservation = new Map(
      reservations
        .filter((r) => r.seed.loanKey)
        .map((r) => [r.seed.loanKey as string, reservationIds.get(r.seed.key)]),
    );

    // 4. Available copies: loans still out and READY holds are off the shelf.
    for (const [bookId, availableCopies] of available) {
      await manager.getRepository(Book).update({ id: bookId }, { availableCopies });
    }

    // 5. Notifications and audit entries, each dated with the event it records.
    const mona = await manager.getRepository(User).findOneByOrFail({ email: MONA });
    audit.push({
      action: AuditAction.ROLE_CHANGED,
      actorId: admin.id,
      entityType: "user",
      entityId: mona.id,
      details: { from: UserRole.MEMBER, to: UserRole.LIBRARIAN },
      createdAt: at(addDays(today, -MONA_PROMOTED_DAYS_AGO), 10),
    });
    for (const loan of loans.values()) {
      const loanId = loanIds.get(loan.seed.key) as number;
      const title = loan.book.title;
      notify(
        loan.member,
        NotificationType.LOAN_ISSUED,
        { title, dueDate: loan.originalDueDate },
        LOAN_LINK,
        at(loan.issueDate, 10),
      );
      audit.push({
        action: AuditAction.LOAN_ISSUED,
        actorId: loan.issuer.id,
        entityType: "loan",
        entityId: loanId,
        details: {
          memberId: loan.member.id,
          bookId: loan.book.id,
          dueDate: loan.originalDueDate,
          fromReservation: fromReservation.get(loan.seed.key) ?? null,
        },
        createdAt: at(loan.issueDate, 10),
      });
      if (loan.dueReminderSentAt) {
        notify(
          loan.member,
          NotificationType.LOAN_DUE_SOON,
          { title, dueDate: loan.dueDate },
          LOAN_LINK,
          loan.dueReminderSentAt,
        );
      }
      if (loan.overdueNotifiedAt) {
        notify(
          loan.member,
          NotificationType.LOAN_OVERDUE,
          { title, dueDate: loan.dueDate },
          LOAN_LINK,
          loan.overdueNotifiedAt,
        );
      }
      if (!loan.returnDate) continue;
      audit.push({
        action: AuditAction.LOAN_RETURNED,
        actorId: loan.issuer.id,
        entityType: "loan",
        entityId: loanId,
        details: {
          memberId: loan.member.id,
          bookId: loan.book.id,
          daysLate: loan.daysLate,
          fine: loan.fineAmount,
        },
        createdAt: at(loan.returnDate, 12),
      });
      const fineId = fineIds.get(loan.seed.key);
      if (!loan.fine || !loan.fineAmount || fineId === undefined) continue;
      notify(
        loan.member,
        NotificationType.FINE_CREATED,
        { title, amount: loan.fineAmount, days: loan.daysLate },
        FINE_LINK,
        at(loan.returnDate, 12),
      );
      if (loan.fine.status === FineStatus.WAIVED) {
        audit.push({
          action: AuditAction.FINE_WAIVED,
          actorId: admin.id,
          entityType: "fine",
          entityId: fineId,
          details: { reason: loan.fine.reason ?? null, amount: loan.fineAmount },
          createdAt: at(addDays(loan.returnDate, 1), 11),
        });
      }
    }
    for (const r of reservations) {
      if (r.seed.status !== ReservationStatus.READY || !r.heldDate) continue;
      const heldAt = at(r.heldDate, 12);
      notify(
        r.member,
        NotificationType.RESERVATION_READY,
        {
          title: r.book.title,
          expiresAt: new Date(heldAt.getTime() + policy.reservationHoldDays * 86_400_000),
        },
        RESERVATION_LINK,
        heldAt,
      );
    }
    notifications.sort((a, b) => (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime());
    audit.sort((a, b) => (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime());
    await manager.getRepository(Notification).insert(notifications);
    await manager.getRepository(AuditLog).save(manager.getRepository(AuditLog).create(audit));

    console.log(
      `Circulation demo data: ${loans.size} loans, ${fineIds.size} fines, ` +
        `${reservations.length} reservations, ${notifications.length} notifications, ` +
        `${audit.length} audit entries.`,
    );
  });
}
