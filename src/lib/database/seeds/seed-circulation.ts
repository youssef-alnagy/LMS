/**
 * Demo circulation data for `npm run db:seed -- --demo`, run after seed-demo.ts: loans, reservations,
 * fines, notifications and audit entries for the demo staff and members.
 *
 * It is written only into a database that has no loans yet, so re-running never duplicates or
 * rewrites anything, and loans made in the app are never touched. Dates are relative to the
 * library's today, so a fresh demo database always has current, due-soon and overdue loans.
 *
 * The rows follow the same rules as the services, and `planCirculation` checks them before anything
 * is written:
 * - a loan's due date is issue date + loan period, plus one loan period per renewal (renewedDueDate);
 * - a fine exists only on a RETURNED loan that came back late, with the amount returnLoan would
 *   charge (days late × daily rate, capped) and the reason in the member's language;
 * - a member with an unpaid fine has no loan issued after that fine;
 * - every ACTIVE/OVERDUE loan and READY hold takes one copy out of `available_copies`, and a PENDING
 *   reservation exists only for a book with no available copy;
 * - notification texts use the app's templates in the recipient's language, and audit `details`
 *   have the shapes the services write.
 */
import type { DataSource, EntityManager } from "typeorm";
import {
  AuditAction,
  FineStatus,
  LoanStatus,
  NotificationType,
  ReservationStatus,
  UserRole,
} from "@/enums";
import { AuditLog } from "@/features/audit-log/server/audit-log.entity";
import { Book } from "@/features/books/server/book.entity";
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

const LAYLA = "librarian@library.local";
const MONA = "mona.elsayed@library.local";

const ISBN = {
  nineteenEightyFour: "9780451524935",
  animalFarm: "9780451526342",
  cleanCode: "9780132350884",
  pragmaticProgrammer: "9780135957059",
  prideAndPrejudice: "9780141439518",
  briefHistoryOfTime: "9780553380163",
  sapiens: "9780062316110",
  thinkingFastAndSlow: "9780374533557",
  yacoubianBuilding: "9789771430353",
  atomicHabits: "9780735211292",
  cleanArchitecture: "9780134494166",
  hobbit: "9780547928227",
  orientExpress: "9780062073488",
  shining: "9780307743657",
  digitalMinimalism: "9780525536512",
  securingDevOps: "9781617294136",
  crimeAndPunishment: "9780140449266",
  stranger: "9780679734529",
  romanHistory: "9780140449884",
  braveNewWorld: "9780060850524",
  alchemist: "9780061122415",
  harryPotter: "9780439708180",
  daVinciCode: "9780307474278",
  mansSearch: "9780142437230",
  littlePrince: "9780156012195",
  firm: "9780385416344",
  hungryCaterpillar: "9780399226908",
  greatGatsby: "9780743273565",
  headFirst: "9780596007126",
  kafkaOnTheShore: "9781400079278",
  chicago: "9789770931752",
  palaceOfDesire: "9789770932216",
} as const;

/** How a late return's fine was settled; a fine is paid or waived the day after the return. */
type FineOutcome =
  | { status: typeof FineStatus.UNPAID }
  | { status: typeof FineStatus.PAID; collectedBy: string }
  | { status: typeof FineStatus.WAIVED; reason: string };

interface LoanSeed {
  key: string;
  isbn: string;
  member: string;
  issuedBy: string;
  issuedDaysAgo: number;
  renewals?: number;
  /** Leave out for a loan that is still out (ACTIVE or OVERDUE, from its due date). */
  returnedDaysAgo?: number;
  /** Required exactly when the return was late. */
  fine?: FineOutcome;
}

interface ReservationSeed {
  key: string;
  isbn: string;
  member: string;
  reservedDaysAgo: number;
  status: ReservationStatus;
  /** READY: the day the copy was held. EXPIRED: the day the hold was offered. */
  heldDaysAgo?: number;
  /** FULFILLED: the loan the hold became (that loan is issued from the reservation). */
  loanKey?: string;
}

const LOANS: LoanSeed[] = [
  // Returned on time
  {
    key: "L01",
    isbn: ISBN.nineteenEightyFour,
    member: "member1@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 60,
    returnedDaysAgo: 47,
  },
  {
    key: "L02",
    isbn: ISBN.alchemist,
    member: "member2@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 55,
    renewals: 1,
    returnedDaysAgo: 40,
  },
  {
    key: "L03",
    isbn: ISBN.cleanCode,
    member: "ahmed.farouk@library.local",
    issuedBy: MONA,
    issuedDaysAgo: 50,
    returnedDaysAgo: 38,
  },
  {
    key: "L04",
    isbn: ISBN.atomicHabits,
    member: "nour.ibrahim@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 45,
    returnedDaysAgo: 32,
  },
  {
    key: "L05",
    isbn: ISBN.prideAndPrejudice,
    member: "hana.youssef@library.local",
    issuedBy: MONA,
    issuedDaysAgo: 44,
    returnedDaysAgo: 30,
  },
  {
    key: "L06",
    isbn: ISBN.harryPotter,
    member: "youssef.adel@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 40,
    returnedDaysAgo: 28,
  },
  {
    key: "L07",
    isbn: ISBN.briefHistoryOfTime,
    member: "mariam.mostafa@library.local",
    issuedBy: MONA,
    issuedDaysAgo: 38,
    renewals: 1,
    returnedDaysAgo: 20,
  },
  {
    key: "L08",
    isbn: ISBN.daVinciCode,
    member: "hassan.tarek@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 35,
    returnedDaysAgo: 22,
  },
  {
    key: "L09",
    isbn: ISBN.thinkingFastAndSlow,
    member: "dina.samir@library.local",
    issuedBy: MONA,
    issuedDaysAgo: 33,
    returnedDaysAgo: 20,
  },
  {
    key: "L10",
    isbn: ISBN.headFirst,
    member: "mostafa.ali@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 30,
    returnedDaysAgo: 17,
  },
  {
    key: "L11",
    isbn: ISBN.yacoubianBuilding,
    member: "member1@library.local",
    issuedBy: MONA,
    issuedDaysAgo: 28,
    returnedDaysAgo: 15,
  },
  {
    key: "L12",
    isbn: ISBN.mansSearch,
    member: "member2@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 26,
    renewals: 1,
    returnedDaysAgo: 10,
  },
  {
    key: "L13",
    isbn: ISBN.littlePrince,
    member: "ahmed.farouk@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 25,
    returnedDaysAgo: 12,
  },
  {
    key: "L14",
    isbn: ISBN.firm,
    member: "nour.ibrahim@library.local",
    issuedBy: MONA,
    issuedDaysAgo: 24,
    returnedDaysAgo: 11,
  },
  {
    key: "L15",
    isbn: ISBN.hungryCaterpillar,
    member: "hana.youssef@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 20,
    returnedDaysAgo: 6,
  },

  // Returned late, with the fine returnLoan created
  {
    key: "L16",
    isbn: ISBN.pragmaticProgrammer,
    member: "member1@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 40,
    returnedDaysAgo: 20,
    fine: { status: FineStatus.PAID, collectedBy: LAYLA },
  },
  {
    key: "L17",
    isbn: ISBN.greatGatsby,
    member: "hassan.tarek@library.local",
    issuedBy: MONA,
    issuedDaysAgo: 32,
    returnedDaysAgo: 12,
    fine: { status: FineStatus.PAID, collectedBy: MONA },
  },
  {
    key: "L18",
    isbn: ISBN.sapiens,
    member: "dina.samir@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 29,
    returnedDaysAgo: 11,
    fine: { status: FineStatus.WAIVED, reason: "First late return; waived as a courtesy." },
  },
  {
    key: "L19",
    isbn: ISBN.stranger,
    member: "hassan.tarek@library.local",
    issuedBy: MONA,
    issuedDaysAgo: 30,
    returnedDaysAgo: 5,
    fine: { status: FineStatus.UNPAID },
  },
  {
    key: "L20",
    isbn: ISBN.romanHistory,
    member: "tamer.hosny@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 50,
    returnedDaysAgo: 20,
    fine: { status: FineStatus.UNPAID },
  },

  // Still out and not yet due (L25 is due within the reminder window)
  {
    key: "L21",
    isbn: ISBN.cleanArchitecture,
    member: "member2@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 5,
  },
  {
    key: "L22",
    isbn: ISBN.hobbit,
    member: "ahmed.farouk@library.local",
    issuedBy: MONA,
    issuedDaysAgo: 7,
  },
  {
    key: "L23",
    isbn: ISBN.atomicHabits,
    member: "nour.ibrahim@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 20,
    renewals: 1,
  },
  {
    key: "L24",
    isbn: ISBN.orientExpress,
    member: "hana.youssef@library.local",
    issuedBy: MONA,
    issuedDaysAgo: 3,
  },
  {
    key: "L25",
    isbn: ISBN.shining,
    member: "youssef.adel@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 12,
  },
  {
    key: "L26",
    isbn: ISBN.digitalMinimalism,
    member: "mariam.mostafa@library.local",
    issuedBy: MONA,
    issuedDaysAgo: 2,
  },
  {
    key: "L27",
    isbn: ISBN.palaceOfDesire,
    member: "member1@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 6,
  },
  {
    key: "L28",
    isbn: ISBN.securingDevOps,
    member: "mostafa.ali@library.local",
    issuedBy: MONA,
    issuedDaysAgo: 1,
  },
  // Both copies of Kafka on the Shore are out, so R01 and R02 can wait in the queue.
  {
    key: "L29",
    isbn: ISBN.kafkaOnTheShore,
    member: "member2@library.local",
    issuedBy: MONA,
    issuedDaysAgo: 4,
  },
  {
    key: "L30",
    isbn: ISBN.kafkaOnTheShore,
    member: "dina.samir@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 9,
  },

  // Overdue: still out after the due date. No fine yet: returnLoan creates it on return.
  {
    key: "L31",
    isbn: ISBN.crimeAndPunishment,
    member: "member1@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 30,
  },
  {
    key: "L32",
    isbn: ISBN.braveNewWorld,
    member: "dina.samir@library.local",
    issuedBy: MONA,
    issuedDaysAgo: 20,
  },
  {
    key: "L33",
    isbn: ISBN.chicago,
    member: "hassan.tarek@library.local",
    issuedBy: MONA,
    issuedDaysAgo: 25,
  },
  {
    key: "L34",
    isbn: ISBN.animalFarm,
    member: "tamer.hosny@library.local",
    issuedBy: LAYLA,
    issuedDaysAgo: 45,
  },
];

const RESERVATIONS: ReservationSeed[] = [
  {
    key: "R01",
    isbn: ISBN.kafkaOnTheShore,
    member: "ahmed.farouk@library.local",
    reservedDaysAgo: 3,
    status: ReservationStatus.PENDING,
  },
  {
    key: "R02",
    isbn: ISBN.kafkaOnTheShore,
    member: "mostafa.ali@library.local",
    reservedDaysAgo: 2,
    status: ReservationStatus.PENDING,
  },
  {
    key: "R03",
    isbn: ISBN.nineteenEightyFour,
    member: "ahmed.farouk@library.local",
    reservedDaysAgo: 5,
    status: ReservationStatus.READY,
    heldDaysAgo: 1,
  },
  {
    key: "R04",
    isbn: ISBN.harryPotter,
    member: "nour.ibrahim@library.local",
    reservedDaysAgo: 4,
    status: ReservationStatus.READY,
    heldDaysAgo: 0,
  },
  {
    key: "R05",
    isbn: ISBN.alchemist,
    member: "member2@library.local",
    reservedDaysAgo: 58,
    status: ReservationStatus.FULFILLED,
    loanKey: "L02",
  },
  {
    key: "R06",
    isbn: ISBN.cleanCode,
    member: "ahmed.farouk@library.local",
    reservedDaysAgo: 52,
    status: ReservationStatus.FULFILLED,
    loanKey: "L03",
  },
  {
    key: "R07",
    isbn: ISBN.briefHistoryOfTime,
    member: "youssef.adel@library.local",
    reservedDaysAgo: 20,
    status: ReservationStatus.CANCELLED,
  },
  {
    key: "R08",
    isbn: ISBN.daVinciCode,
    member: "mariam.mostafa@library.local",
    reservedDaysAgo: 15,
    status: ReservationStatus.CANCELLED,
  },
  {
    key: "R09",
    isbn: ISBN.prideAndPrejudice,
    member: "mostafa.ali@library.local",
    reservedDaysAgo: 30,
    status: ReservationStatus.EXPIRED,
    heldDaysAgo: 28,
  },
  {
    key: "R10",
    isbn: ISBN.hungryCaterpillar,
    member: "member2@library.local",
    reservedDaysAgo: 25,
    status: ReservationStatus.EXPIRED,
    heldDaysAgo: 23,
  },
];

const LOAN_LINK = "/my/loans";
const FINE_LINK = "/my/fines";
const RESERVATION_LINK = "/my/reservations";

/** Approximate instant of `hour`:00 on a library calendar date (the timezone offset is ignored). */
function at(date: string, hour: number): Date {
  return new Date(`${date}T${String(hour).padStart(2, "0")}:00:00Z`);
}

interface PlannedLoan {
  seed: LoanSeed;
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
    if (chargeable !== (seed.fine !== undefined)) {
      throw new Error(`Loan ${seed.key}: a fine is set exactly when the loan was returned late`);
    }

    // The maintenance job sends the due-soon reminder from DUE_REMINDER_DAYS before the due date and
    // the overdue notice the day after it; mark what it would already have sent by today.
    const reminderDate = addDays(dueDate, -DUE_REMINDER_DAYS);
    const stillOut = returnDate === null;
    const dueReminderSentAt =
      stillOut && daysBetween(reminderDate, today) >= 0
        ? at(daysBetween(issueDate, reminderDate) >= 0 ? reminderDate : issueDate, 8)
        : null;
    const overdueNotifiedAt = overdue ? at(addDays(dueDate, 1), 8) : null;

    loans.set(seed.key, {
      seed,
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

  // checkIssue refuses a loan to a member with an unpaid fine.
  for (const fined of loans.values()) {
    if (fined.seed.fine?.status !== FineStatus.UNPAID || !fined.returnDate) continue;
    for (const loan of loans.values()) {
      if (
        loan.member.id === fined.member.id &&
        daysBetween(fined.returnDate, loan.issueDate) >= 0
      ) {
        throw new Error(`Loan ${loan.seed.key}: issued while ${fined.seed.key}'s fine was unpaid`);
      }
    }
  }

  // BR max active loans per member.
  const outByMember = new Map<number, number>();
  for (const loan of loans.values()) {
    if (loan.returnDate) continue;
    const count = (outByMember.get(loan.member.id) ?? 0) + 1;
    if (count > policy.maxActiveLoans)
      throw new Error(`Member ${loan.seed.member}: more active loans than allowed`);
    outByMember.set(loan.member.id, count);
  }

  const reservations: {
    seed: ReservationSeed;
    book: Book;
    member: User;
    loan: PlannedLoan | null;
  }[] = [];
  for (const seed of RESERVATIONS) {
    const loan = seed.loanKey ? loans.get(seed.loanKey) : undefined;
    if (seed.status === ReservationStatus.FULFILLED) {
      if (!loan || loan.seed.isbn !== seed.isbn || loan.seed.member !== seed.member) {
        throw new Error(
          `Reservation ${seed.key}: must point at the same member's loan of the same book`,
        );
      }
    }
    reservations.push({
      seed,
      book: await book(seed.isbn),
      member: await user(seed.member),
      loan: loan ?? null,
    });
  }

  // Copies: each loan still out and each READY hold takes one; PENDING only when none is left.
  const taken = new Map<number, number>();
  const take = (bookId: number) => taken.set(bookId, (taken.get(bookId) ?? 0) + 1);
  for (const loan of loans.values()) if (!loan.returnDate) take(loan.book.id);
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
    const hasCopy = [...loans.values()].some(
      (l) => !l.returnDate && l.book.id === r.book.id && l.member.id === r.member.id,
    );
    if (open && hasCopy)
      throw new Error(`Reservation ${r.seed.key}: the member already has this book on loan`);
  }

  return {
    loans,
    reservations,
    available,
    admin: await user(env.seed.adminEmail.trim().toLowerCase()),
  };
}

export async function seedCirculation(dataSource: DataSource): Promise<void> {
  await dataSource.transaction(async (manager) => {
    if ((await manager.getRepository(Loan).count()) > 0) {
      console.log("Circulation demo data skipped: the database already has loans.");
      return;
    }
    const policy = await manager.getRepository(PolicySettings).findOneByOrFail({ id: 1 });
    const today = libraryToday();
    const { loans, reservations, available, admin } = await planCirculation(manager, today, policy);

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
      const title = loan.book.title;
      notify(
        loan.member,
        NotificationType.LOAN_ISSUED,
        { title, dueDate: loan.originalDueDate },
        LOAN_LINK,
        at(loan.issueDate, 10),
      );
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
    }

    const reservationIds = new Map<string, number>();
    for (const r of reservations) {
      const heldDate =
        r.seed.heldDaysAgo === undefined ? null : addDays(today, -r.seed.heldDaysAgo);
      const heldAt = heldDate ? at(heldDate, 12) : null;
      const expiresAt = heldAt
        ? new Date(heldAt.getTime() + policy.reservationHoldDays * 86_400_000)
        : null;
      const row = await manager.getRepository(Reservation).save(
        manager.getRepository(Reservation).create({
          bookId: r.book.id,
          memberId: r.member.id,
          reservedAt: at(addDays(today, -r.seed.reservedDaysAgo), 9),
          expiresAt,
          status: r.seed.status,
          loanId: r.seed.loanKey ? (loanIds.get(r.seed.loanKey) as number) : null,
        }),
      );
      reservationIds.set(r.seed.key, row.id);
      if (r.seed.status === ReservationStatus.READY && heldAt && expiresAt) {
        notify(
          r.member,
          NotificationType.RESERVATION_READY,
          { title: r.book.title, expiresAt },
          RESERVATION_LINK,
          heldAt,
        );
      }
    }
    const fromReservation = new Map(
      reservations
        .filter((r) => r.seed.loanKey)
        .map((r) => [r.seed.loanKey as string, reservationIds.get(r.seed.key)]),
    );

    for (const loan of loans.values()) {
      const loanId = loanIds.get(loan.seed.key) as number;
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

      const outcome = loan.seed.fine;
      if (!outcome || !loan.fineAmount) continue;
      const settledAt = at(addDays(loan.returnDate, 1), 11);
      const collector =
        outcome.status === FineStatus.PAID
          ? await manager.getRepository(User).findOneByOrFail({ email: outcome.collectedBy })
          : null;
      const fine = await manager.getRepository(Fine).save(
        manager.getRepository(Fine).create({
          loanId,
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
          waiverReason: outcome.status === FineStatus.WAIVED ? outcome.reason : null,
          createdAt: at(loan.returnDate, 12),
        }),
      );
      notify(
        loan.member,
        NotificationType.FINE_CREATED,
        { title: loan.book.title, amount: loan.fineAmount, days: loan.daysLate },
        FINE_LINK,
        at(loan.returnDate, 12),
      );
      if (outcome.status === FineStatus.WAIVED) {
        audit.push({
          action: AuditAction.FINE_WAIVED,
          actorId: admin.id,
          entityType: "fine",
          entityId: fine.id,
          details: { reason: outcome.reason, amount: loan.fineAmount },
          createdAt: settledAt,
        });
      }
    }

    const mona = await manager.getRepository(User).findOneByOrFail({ email: MONA });
    audit.push({
      action: AuditAction.ROLE_CHANGED,
      actorId: admin.id,
      entityType: "user",
      entityId: mona.id,
      details: { from: UserRole.MEMBER, to: UserRole.LIBRARIAN },
      createdAt: at(addDays(today, -80), 10),
    });

    for (const [bookId, availableCopies] of available) {
      await manager.getRepository(Book).update({ id: bookId }, { availableCopies });
    }
    await manager.getRepository(Notification).insert(notifications);
    await manager.getRepository(AuditLog).insert(audit);

    console.log(
      `Circulation demo data: ${loans.size} loans, ${reservations.length} reservations, ` +
        `${[...loans.values()].filter((l) => l.fineAmount).length} fines, ${notifications.length} notifications, ` +
        `${audit.length} audit entries.`,
    );
  });
}
