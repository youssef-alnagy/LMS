import { createHash } from "crypto";
import type { DataSource, EntityManager } from "typeorm";
import {
  AuditAction,
  FineStatus,
  LoanStatus,
  NotificationType,
  ReservationStatus,
  UserRole,
  UserStatus,
} from "@/enums";
import { AuditLog } from "@/features/audit-log/server/audit-log.entity";
import { Author } from "@/features/authors/server/author.entity";
import { PasswordResetToken } from "@/features/auth/server/password-reset-token.entity";
import { isValidIsbn, normalizeIsbn } from "@/features/books/isbn";
import { Book } from "@/features/books/server/book.entity";
import { booksService } from "@/features/books/server/books.service";
import { Category } from "@/features/categories/server/category.entity";
import { Fine } from "@/features/fines/server/fine.entity";
import { Loan } from "@/features/loans/server/loan.entity";
import { MaintenanceDailyRun } from "@/features/maintenance/server/maintenance-daily-run.entity";
import { Notification } from "@/features/notifications/server/notification.entity";
import { Reservation } from "@/features/reservations/server/reservation.entity";
import { User } from "@/features/users/server/user.entity";
import { hashPassword } from "@/lib/auth/password";
import {
  SEED_BOOKS,
  SEED_CATEGORIES,
  SEED_USERS,
  SEED_AUTHORS,
  assertSeedDataValid,
  dateDaysAgo,
  dateDaysFromNow,
  isoDaysAgo,
} from "./seed-data";

type LoanSeed = {
  key: string;
  bookIsbn: string;
  memberEmail: string;
  issuedByEmail: string;
  issueDate: string;
  dueDate: string;
  returnDate: string | null;
  renewalCount: number;
  status: LoanStatus;
  dueReminderSentAt?: Date | null;
  overdueNotifiedAt?: Date | null;
};

type ReservationSeed = {
  key: string;
  bookIsbn: string;
  memberEmail: string;
  reservedAt: string; // ISO
  expiresAt: string | null; // ISO
  status: ReservationStatus;
  fulfilledLoanKey?: string | null;
};

type FineSeed = {
  loanKey: string;
  memberEmail: string;
  amount: string;
  reason: string;
  status: FineStatus;
  paidAt: string | null; // ISO
  collectedByEmail: string | null;
  waivedAt: string | null; // ISO
  waivedByEmail: string | null;
  waiverReason: string | null;
};

type NotificationSeed = {
  key: string;
  userEmail: string;
  type: NotificationType;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string; // ISO
};

type AuditSeed = {
  key: string;
  action: AuditAction;
  actorEmail: string;
  entityType: string;
  entityIdLookup?: { kind: "loan" | "user" | "fine" | "book"; ref: string } | null;
  details: Record<string, unknown>;
  createdAt: string; // ISO
};

const STAFF1 = "librarian@library.local";
const STAFF2 = "mona.elsayed@library.local";
const ADMIN = "admin@library.local";

// Realistic circulation plan (references members/books by natural keys).
const LOANS: LoanSeed[] = [
  // Returned loans (history)
  { key: "L001", bookIsbn: "9780451524935", memberEmail: "member1@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(60), dueDate: dateDaysAgo(46), returnDate: dateDaysAgo(47), renewalCount: 0, status: LoanStatus.RETURNED },
  { key: "L002", bookIsbn: "9780061122415", memberEmail: "member2@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(55), dueDate: dateDaysAgo(41), returnDate: dateDaysAgo(40), renewalCount: 1, status: LoanStatus.RETURNED },
  { key: "L003", bookIsbn: "9780132350884", memberEmail: "ahmed.farouk@library.local", issuedByEmail: STAFF2, issueDate: dateDaysAgo(50), dueDate: dateDaysAgo(36), returnDate: dateDaysAgo(38), renewalCount: 0, status: LoanStatus.RETURNED },
  { key: "L004", bookIsbn: "9780735211292", memberEmail: "nour.ibrahim@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(45), dueDate: dateDaysAgo(31), returnDate: dateDaysAgo(30), renewalCount: 0, status: LoanStatus.RETURNED },
  { key: "L005", bookIsbn: "9780141439518", memberEmail: "hana.youssef@library.local", issuedByEmail: STAFF2, issueDate: dateDaysAgo(44), dueDate: dateDaysAgo(30), returnDate: dateDaysAgo(25), renewalCount: 0, status: LoanStatus.RETURNED },
  { key: "L006", bookIsbn: "9780439708180", memberEmail: "youssef.adel@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(40), dueDate: dateDaysAgo(26), returnDate: dateDaysAgo(28), renewalCount: 0, status: LoanStatus.RETURNED },
  { key: "L007", bookIsbn: "9780553380163", memberEmail: "mariam.mostafa@library.local", issuedByEmail: STAFF2, issueDate: dateDaysAgo(38), dueDate: dateDaysAgo(24), returnDate: dateDaysAgo(20), renewalCount: 1, status: LoanStatus.RETURNED },
  { key: "L008", bookIsbn: "9780307474278", memberEmail: "hassan.tarek@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(35), dueDate: dateDaysAgo(21), returnDate: dateDaysAgo(22), renewalCount: 0, status: LoanStatus.RETURNED },
  { key: "L009", bookIsbn: "9780374533557", memberEmail: "dina.samir@library.local", issuedByEmail: STAFF2, issueDate: dateDaysAgo(33), dueDate: dateDaysAgo(19), returnDate: dateDaysAgo(18), renewalCount: 0, status: LoanStatus.RETURNED },
  { key: "L010", bookIsbn: "9780596007126", memberEmail: "mostafa.ali@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(30), dueDate: dateDaysAgo(16), returnDate: dateDaysAgo(15), renewalCount: 0, status: LoanStatus.RETURNED },
  { key: "L011", bookIsbn: "9789774246951", memberEmail: "member1@library.local", issuedByEmail: STAFF2, issueDate: dateDaysAgo(28), dueDate: dateDaysAgo(14), returnDate: dateDaysAgo(13), renewalCount: 0, status: LoanStatus.RETURNED },
  { key: "L012", bookIsbn: "9780142437230", memberEmail: "member2@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(26), dueDate: dateDaysAgo(12), returnDate: dateDaysAgo(10), renewalCount: 1, status: LoanStatus.RETURNED },
  { key: "L013", bookIsbn: "9780156012195", memberEmail: "ahmed.farouk@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(25), dueDate: dateDaysAgo(11), returnDate: dateDaysAgo(9), renewalCount: 0, status: LoanStatus.RETURNED },
  { key: "L014", bookIsbn: "9780385416344", memberEmail: "nour.ibrahim@library.local", issuedByEmail: STAFF2, issueDate: dateDaysAgo(24), dueDate: dateDaysAgo(10), returnDate: dateDaysAgo(8), renewalCount: 0, status: LoanStatus.RETURNED },
  { key: "L015", bookIsbn: "9780399226908", memberEmail: "hana.youssef@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(20), dueDate: dateDaysAgo(6), returnDate: dateDaysAgo(6), renewalCount: 0, status: LoanStatus.RETURNED },

  // Returned but was late (had/has fine scenarios)
  { key: "L016", bookIsbn: "9780135957059", memberEmail: "member1@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(40), dueDate: dateDaysAgo(26), returnDate: dateDaysAgo(20), renewalCount: 0, status: LoanStatus.RETURNED },
  { key: "L017", bookIsbn: "9780743273565", memberEmail: "hassan.tarek@library.local", issuedByEmail: STAFF2, issueDate: dateDaysAgo(32), dueDate: dateDaysAgo(18), returnDate: dateDaysAgo(12), renewalCount: 0, status: LoanStatus.RETURNED },
  { key: "L018", bookIsbn: "9780062316097", memberEmail: "dina.samir@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(29), dueDate: dateDaysAgo(15), returnDate: dateDaysAgo(11), renewalCount: 0, status: LoanStatus.RETURNED },

  // Active loans (currently borrowed, due in future)
  { key: "L019", bookIsbn: "9780134494166", memberEmail: "member2@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(5), dueDate: dateDaysFromNow(9), returnDate: null, renewalCount: 0, status: LoanStatus.ACTIVE },
  { key: "L020", bookIsbn: "9780547928227", memberEmail: "ahmed.farouk@library.local", issuedByEmail: STAFF2, issueDate: dateDaysAgo(7), dueDate: dateDaysFromNow(7), returnDate: null, renewalCount: 0, status: LoanStatus.ACTIVE },
  { key: "L021", bookIsbn: "9780735211292", memberEmail: "nour.ibrahim@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(10), dueDate: dateDaysFromNow(4), returnDate: null, renewalCount: 1, status: LoanStatus.ACTIVE, dueReminderSentAt: new Date(isoDaysAgo(2)) },
  { key: "L022", bookIsbn: "9780062073488", memberEmail: "hana.youssef@library.local", issuedByEmail: STAFF2, issueDate: dateDaysAgo(3), dueDate: dateDaysFromNow(11), returnDate: null, renewalCount: 0, status: LoanStatus.ACTIVE },
  { key: "L023", bookIsbn: "9780307743657", memberEmail: "youssef.adel@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(12), dueDate: dateDaysFromNow(2), returnDate: null, renewalCount: 0, status: LoanStatus.ACTIVE, dueReminderSentAt: new Date(isoDaysAgo(1)) },
  { key: "L024", bookIsbn: "9780525536512", memberEmail: "mariam.mostafa@library.local", issuedByEmail: STAFF2, issueDate: dateDaysAgo(2), dueDate: dateDaysFromNow(12), returnDate: null, renewalCount: 0, status: LoanStatus.ACTIVE },
  { key: "L025", bookIsbn: "9789770932209", memberEmail: "member1@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(6), dueDate: dateDaysFromNow(8), returnDate: null, renewalCount: 0, status: LoanStatus.ACTIVE },
  { key: "L026", bookIsbn: "9781617294136", memberEmail: "mostafa.ali@library.local", issuedByEmail: STAFF2, issueDate: dateDaysAgo(1), dueDate: dateDaysFromNow(13), returnDate: null, renewalCount: 0, status: LoanStatus.ACTIVE },

  // Overdue loans (due date in past, no return date)
  { key: "L027", bookIsbn: "9780140449266", memberEmail: "member1@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(30), dueDate: dateDaysAgo(16), returnDate: null, renewalCount: 0, status: LoanStatus.OVERDUE, dueReminderSentAt: new Date(isoDaysAgo(18)), overdueNotifiedAt: new Date(isoDaysAgo(15)) },
  { key: "L028", bookIsbn: "9780679734529", memberEmail: "hassan.tarek@library.local", issuedByEmail: STAFF2, issueDate: dateDaysAgo(25), dueDate: dateDaysAgo(11), returnDate: null, renewalCount: 1, status: LoanStatus.OVERDUE, dueReminderSentAt: new Date(isoDaysAgo(13)), overdueNotifiedAt: new Date(isoDaysAgo(10)) },
  { key: "L029", bookIsbn: "9780140449884", memberEmail: "tamer.hosny@library.local", issuedByEmail: STAFF1, issueDate: dateDaysAgo(45), dueDate: dateDaysAgo(31), returnDate: null, renewalCount: 0, status: LoanStatus.OVERDUE, dueReminderSentAt: new Date(isoDaysAgo(33)), overdueNotifiedAt: new Date(isoDaysAgo(30)) },
  { key: "L030", bookIsbn: "9780060850524", memberEmail: "dina.samir@library.local", issuedByEmail: STAFF2, issueDate: dateDaysAgo(20), dueDate: dateDaysAgo(6), returnDate: null, renewalCount: 0, status: LoanStatus.OVERDUE, dueReminderSentAt: new Date(isoDaysAgo(8)), overdueNotifiedAt: new Date(isoDaysAgo(5)) },
];

const RESERVATIONS: ReservationSeed[] = [
  // PENDING (queue) - book currently fully borrowed / limited
  { key: "R001", bookIsbn: "9780735211292", memberEmail: "member2@library.local", reservedAt: isoDaysAgo(3, 9, 0), expiresAt: null, status: ReservationStatus.PENDING },
  { key: "R002", bookIsbn: "9780735211292", memberEmail: "dina.samir@library.local", reservedAt: isoDaysAgo(2, 11, 30), expiresAt: null, status: ReservationStatus.PENDING },
  // READY (hold ready for pickup)
  { key: "R003", bookIsbn: "9780451524935", memberEmail: "ahmed.farouk@library.local", reservedAt: isoDaysAgo(5, 10, 0), expiresAt: isoDaysAgo(-1, 10, 0), status: ReservationStatus.READY },
  { key: "R004", bookIsbn: "9780439708180", memberEmail: "nour.ibrahim@library.local", reservedAt: isoDaysAgo(4, 14, 0), expiresAt: isoDaysAgo(-2, 14, 0), status: ReservationStatus.READY },
  // FULFILLED (linked to a past loan)
  { key: "R005", bookIsbn: "9780061122415", memberEmail: "member2@library.local", reservedAt: isoDaysAgo(58, 9, 0), expiresAt: isoDaysAgo(55, 9, 0), status: ReservationStatus.FULFILLED, fulfilledLoanKey: "L002" },
  { key: "R006", bookIsbn: "9780132350884", memberEmail: "ahmed.farouk@library.local", reservedAt: isoDaysAgo(52, 12, 0), expiresAt: isoDaysAgo(49, 12, 0), status: ReservationStatus.FULFILLED, fulfilledLoanKey: "L003" },
  // CANCELLED
  { key: "R007", bookIsbn: "9780553380163", memberEmail: "youssef.adel@library.local", reservedAt: isoDaysAgo(20, 8, 0), expiresAt: null, status: ReservationStatus.CANCELLED },
  { key: "R008", bookIsbn: "9780307474278", memberEmail: "mariam.mostafa@library.local", reservedAt: isoDaysAgo(15, 16, 0), expiresAt: null, status: ReservationStatus.CANCELLED },
  // EXPIRED
  { key: "R009", bookIsbn: "9780141439518", memberEmail: "mostafa.ali@library.local", reservedAt: isoDaysAgo(30, 9, 0), expiresAt: isoDaysAgo(27, 9, 0), status: ReservationStatus.EXPIRED },
  { key: "R010", bookIsbn: "9780399226908", memberEmail: "member2@library.local", reservedAt: isoDaysAgo(25, 13, 0), expiresAt: isoDaysAgo(22, 13, 0), status: ReservationStatus.EXPIRED },
];

const FINES: FineSeed[] = [
  // Unpaid fine for overdue loan
  { loanKey: "L027", memberEmail: "member1@library.local", amount: "32.00", reason: "Overdue fine: 16 day(s) late for \"Crime and Punishment\".", status: FineStatus.UNPAID, paidAt: null, collectedByEmail: null, waivedAt: null, waivedByEmail: null, waiverReason: null },
  { loanKey: "L028", memberEmail: "hassan.tarek@library.local", amount: "22.00", reason: "Overdue fine: 11 day(s) late for \"The Stranger\".", status: FineStatus.UNPAID, paidAt: null, collectedByEmail: null, waivedAt: null, waivedByEmail: null, waiverReason: null },
  { loanKey: "L030", memberEmail: "dina.samir@library.local", amount: "12.00", reason: "Overdue fine: 6 day(s) late for \"Brave New World\".", status: FineStatus.UNPAID, paidAt: null, collectedByEmail: null, waivedAt: null, waivedByEmail: null, waiverReason: null },
  // Paid fine (returned late, paid at desk)
  { loanKey: "L016", memberEmail: "member1@library.local", amount: "12.00", reason: "Overdue fine: 6 day(s) late for \"The Pragmatic Programmer\".", status: FineStatus.PAID, paidAt: isoDaysAgo(20, 12, 30), collectedByEmail: STAFF1, waivedAt: null, waivedByEmail: null, waiverReason: null },
  { loanKey: "L017", memberEmail: "hassan.tarek@library.local", amount: "12.00", reason: "Overdue fine: 6 day(s) late for \"The Great Gatsby\".", status: FineStatus.PAID, paidAt: isoDaysAgo(12, 10, 15), collectedByEmail: STAFF2, waivedAt: null, waivedByEmail: null, waiverReason: null },
  // Waived fine
  { loanKey: "L018", memberEmail: "dina.samir@library.local", amount: "8.00", reason: "Overdue fine: 4 day(s) late for \"Sapiens: A Brief History of Humankind\".", status: FineStatus.WAIVED, paidAt: null, collectedByEmail: null, waivedAt: isoDaysAgo(11, 9, 45), waivedByEmail: ADMIN, waiverReason: "First-time late return; waived as a courtesy." },
  // Unpaid fine for long-overdue loan
  { loanKey: "L029", memberEmail: "tamer.hosny@library.local", amount: "62.00", reason: "Overdue fine: 31 day(s) late for \"Roman History: The Reign of Augustus\".", status: FineStatus.UNPAID, paidAt: null, collectedByEmail: null, waivedAt: null, waivedByEmail: null, waiverReason: null },
];

const NOTIFICATIONS: NotificationSeed[] = [
  { key: "N001", userEmail: "member1@library.local", type: NotificationType.LOAN_ISSUED, message: "تم استعارة كتاب \"Palace Walk (Bayn al-Qasrayn)\". تاريخ الاستحقاق: " + dateDaysFromNow(8) + ".", link: "/my/loans", isRead: true, createdAt: isoDaysAgo(6, 9, 5) },
  { key: "N002", userEmail: "member2@library.local", type: NotificationType.LOAN_ISSUED, message: "You borrowed \"Clean Architecture\". Due date: " + dateDaysFromNow(9) + ".", link: "/my/loans", isRead: true, createdAt: isoDaysAgo(5, 10, 0) },
  { key: "N003", userEmail: "ahmed.farouk@library.local", type: NotificationType.LOAN_ISSUED, message: "تم استعارة كتاب \"The Hobbit\". تاريخ الاستحقاق: " + dateDaysFromNow(7) + ".", link: "/my/loans", isRead: false, createdAt: isoDaysAgo(7, 11, 0) },
  { key: "N004", userEmail: "nour.ibrahim@library.local", type: NotificationType.LOAN_DUE_SOON, message: "Reminder: \"Atomic Habits\" is due soon on " + dateDaysFromNow(4) + ".", link: "/my/loans", isRead: false, createdAt: isoDaysAgo(2, 8, 0) },
  { key: "N005", userEmail: "youssef.adel@library.local", type: NotificationType.LOAN_DUE_SOON, message: "Reminder: \"The Shining\" is due soon on " + dateDaysFromNow(2) + ".", link: "/my/loans", isRead: false, createdAt: isoDaysAgo(1, 8, 0) },
  { key: "N006", userEmail: "member1@library.local", type: NotificationType.LOAN_OVERDUE, message: "كتاب \"Crime and Punishment\" متأخر. يرجى إعادته في أقرب وقت لتجنب زيادة الغرامة.", link: "/my/loans", isRead: false, createdAt: isoDaysAgo(15, 9, 0) },
  { key: "N007", userEmail: "hassan.tarek@library.local", type: NotificationType.LOAN_OVERDUE, message: "\"The Stranger\" is overdue. Please return it as soon as possible to avoid additional fines.", link: "/my/loans", isRead: false, createdAt: isoDaysAgo(10, 9, 0) },
  { key: "N008", userEmail: "dina.samir@library.local", type: NotificationType.LOAN_OVERDUE, message: "كتاب \"Brave New World\" متأخر. يرجى إعادته في أقرب وقت لتجنب زيادة الغرامة.", link: "/my/loans", isRead: true, createdAt: isoDaysAgo(5, 9, 0) },
  { key: "N009", userEmail: "ahmed.farouk@library.local", type: NotificationType.RESERVATION_READY, message: "حجزك لكتاب \"1984\" جاهز الآن. يرجى الاستلام قبل انتهاء فترة الحجز.", link: "/my/reservations", isRead: false, createdAt: isoDaysAgo(2, 10, 30) },
  { key: "N010", userEmail: "nour.ibrahim@library.local", type: NotificationType.RESERVATION_READY, message: "Your reservation for \"Harry Potter and the Sorcerer's Stone\" is ready for pickup.", link: "/my/reservations", isRead: false, createdAt: isoDaysAgo(1, 14, 15) },
  { key: "N011", userEmail: "member1@library.local", type: NotificationType.FINE_CREATED, message: "تم تسجيل غرامة بمبلغ 32.00 جنيه على كتاب \"Crime and Punishment\".", link: "/my/fines", isRead: false, createdAt: isoDaysAgo(15, 9, 5) },
  { key: "N012", userEmail: "hassan.tarek@library.local", type: NotificationType.FINE_CREATED, message: "A fine of 22.00 EGP was recorded for \"The Stranger\".", link: "/my/fines", isRead: true, createdAt: isoDaysAgo(10, 9, 5) },
  { key: "N013", userEmail: "dina.samir@library.local", type: NotificationType.FINE_CREATED, message: "تم تسجيل غرامة بمبلغ 8.00 جنيه على كتاب \"Sapiens: A Brief History of Humankind\".", link: "/my/fines", isRead: true, createdAt: isoDaysAgo(11, 8, 0) },
  { key: "N014", userEmail: "tamer.hosny@library.local", type: NotificationType.FINE_CREATED, message: "تم تسجيل غرامة بمبلغ 62.00 جنيه على كتاب \"Roman History: The Reign of Augustus\".", link: "/my/fines", isRead: false, createdAt: isoDaysAgo(30, 9, 5) },
];

const AUDIT_LOGS: AuditSeed[] = [
  { key: "A001", action: AuditAction.POLICY_CHANGED, actorEmail: ADMIN, entityType: "policy", entityIdLookup: null, details: { seedKey: "A001", note: "Initialized default circulation policies." }, createdAt: isoDaysAgo(90, 9, 0) },
  { key: "A002", action: AuditAction.ROLE_CHANGED, actorEmail: ADMIN, entityType: "user", entityIdLookup: { kind: "user", ref: "mona.elsayed@library.local" }, details: { seedKey: "A002", from: "MEMBER", to: "LIBRARIAN" }, createdAt: isoDaysAgo(80, 10, 0) },
  { key: "A003", action: AuditAction.LOAN_ISSUED, actorEmail: STAFF1, entityType: "loan", entityIdLookup: { kind: "loan", ref: "L001" }, details: { seedKey: "A003", bookIsbn: "9780451524935", memberEmail: "member1@library.local" }, createdAt: isoDaysAgo(60, 9, 0) },
  { key: "A004", action: AuditAction.LOAN_RETURNED, actorEmail: STAFF1, entityType: "loan", entityIdLookup: { kind: "loan", ref: "L001" }, details: { seedKey: "A004", bookIsbn: "9780451524935", memberEmail: "member1@library.local" }, createdAt: isoDaysAgo(47, 12, 0) },
  { key: "A005", action: AuditAction.LOAN_ISSUED, actorEmail: STAFF2, entityType: "loan", entityIdLookup: { kind: "loan", ref: "L016" }, details: { seedKey: "A005", bookIsbn: "9780135957059", memberEmail: "member1@library.local" }, createdAt: isoDaysAgo(40, 9, 0) },
  { key: "A006", action: AuditAction.LOAN_RETURNED, actorEmail: STAFF1, entityType: "loan", entityIdLookup: { kind: "loan", ref: "L016" }, details: { seedKey: "A006", bookIsbn: "9780135957059", memberEmail: "member1@library.local", lateDays: 6 }, createdAt: isoDaysAgo(20, 12, 30) },
  { key: "A007", action: AuditAction.FINE_WAIVED, actorEmail: ADMIN, entityType: "fine", entityIdLookup: { kind: "fine", ref: "L018" }, details: { seedKey: "A007", reason: "First-time late return; waived as a courtesy." }, createdAt: isoDaysAgo(11, 9, 45) },
  { key: "A008", action: AuditAction.LOAN_ISSUED, actorEmail: STAFF1, entityType: "loan", entityIdLookup: { kind: "loan", ref: "L027" }, details: { seedKey: "A008", bookIsbn: "9780140449266", memberEmail: "member1@library.local" }, createdAt: isoDaysAgo(30, 9, 0) },
];

function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

async function ensureUsers(ds: DataSource): Promise<{ created: number; existing: number }> {
  const repo = ds.getRepository(User);
  let created = 0;
  let existing = 0;
  for (const u of SEED_USERS) {
    const email = u.email.trim().toLowerCase();
    const found = await repo.findOneBy({ email });
    if (found) {
      existing++;
      continue;
    }
    await repo.insert({
      fullName: u.fullName,
      email,
      passwordHash: await hashPassword(u.password),
      role: u.role,
      status: u.status,
      preferredLanguage: u.preferredLanguage,
      phone: u.phone,
    });
    created++;
  }
  return { created, existing };
}

async function ensureCategories(ds: DataSource): Promise<Map<string, number>> {
  const repo = ds.getRepository(Category);
  const ids = new Map<string, number>();
  const legacy: Record<string, string> = {
    Programming: "Programming (البرمجة)",
    Fiction: "Fiction (روايات)",
    Science: "Science (العلوم)",
    History: "History (التاريخ)",
    Psychology: "Psychology (علم النفس)",
    Poetry: "Poetry (الشعر)",
  };
  for (const c of SEED_CATEGORIES) {
    const oldName = legacy[c.name];
    if (oldName && !(await repo.existsBy({ name: c.name }))) {
      // rename legacy mixed name if present
      await repo.update({ name: oldName }, { name: c.name });
    }
    let row = await repo.findOneBy({ name: c.name });
    if (!row) {
      row = await repo.save(repo.create({ name: c.name, description: c.description }));
    } else if (row.description !== c.description) {
      row.description = c.description;
      await repo.save(row);
    }
    ids.set(c.name, row.id);
  }
  return ids;
}

async function ensureAuthors(ds: DataSource): Promise<Map<string, number>> {
  const repo = ds.getRepository(Author);
  const ids = new Map<string, number>();
  for (const a of SEED_AUTHORS) {
    let row = await repo.findOneBy({ name: a.name });
    const profile = {
      biography: a.biography,
      nationality: a.nationality,
      birthYear: a.birthYear,
      deathYear: a.deathYear,
      achievements: a.achievements,
    };
    if (!row) {
      row = await repo.save(repo.create({ name: a.name, ...profile }));
    } else {
      const changed = (Object.keys(profile) as (keyof typeof profile)[]).some((k) => (row as any)[k] !== profile[k]);
      if (changed) {
        await repo.update({ id: row.id }, profile);
      }
    }
    ids.set(a.key, row.id);
  }
  return ids;
}

async function ensureBooks(ds: DataSource, categoryIds: Map<string, number>, authorIds: Map<string, number>): Promise<{ created: number; existing: number }> {
  const repo = ds.getRepository(Book);
  let created = 0;
  let existing = 0;
  for (const b of SEED_BOOKS) {
    const isbn = normalizeIsbn(b.isbn);
    if (!isValidIsbn(isbn)) throw new Error(`Invalid seed ISBN: ${b.isbn} (${b.title})`);
    const found = await repo.findOneBy({ isbn });
    if (found) { existing++; continue; }
    const categoryId = categoryIds.get(b.category);
    if (!categoryId) throw new Error(`Missing category for book ${b.title}: ${b.category}`);
    const ids = b.authorKeys.map((k) => {
      const id = authorIds.get(k);
      if (!id) throw new Error(`Missing author key ${k} for book ${b.title}`);
      return id;
    });
    // Use service for validation/normal behavior on new books.
    await booksService.createBook({
      title: b.title,
      isbn,
      authorIds: ids,
      categoryId,
      publisher: b.publisher,
      publicationYear: b.publicationYear,
      language: b.language as any,
      description: b.description,
      coverUrl: b.coverUrl,
      totalCopies: b.totalCopies,
    });
    created++;
  }
  return { created, existing };
}

async function ensureLoans(ds: DataSource): Promise<Map<string, Loan>> {
  const repo = ds.getRepository(Loan);
  const users = ds.getRepository(User);
  const books = ds.getRepository(Book);
  const map = new Map<string, Loan>();

  for (const l of LOANS) {
    const member = await users.findOneBy({ email: l.memberEmail.toLowerCase() });
    const issuer = await users.findOneBy({ email: l.issuedByEmail.toLowerCase() });
    const book = await books.findOneBy({ isbn: normalizeIsbn(l.bookIsbn) });
    if (!member) throw new Error(`Loan ${l.key}: member not found ${l.memberEmail}`);
    if (!issuer) throw new Error(`Loan ${l.key}: issuer not found ${l.issuedByEmail}`);
    if (!book) throw new Error(`Loan ${l.key}: book not found ${l.bookIsbn}`);

    // Idempotency natural key: same book, member, issueDate, dueDate
    let row = await repo.findOne({ where: { bookId: book.id, memberId: member.id, issueDate: l.issueDate, dueDate: l.dueDate } });
    if (!row) {
      row = repo.create({
        bookId: book.id,
        memberId: member.id,
        issuedById: issuer.id,
        issueDate: l.issueDate,
        dueDate: l.dueDate,
        returnDate: l.returnDate,
        renewalCount: l.renewalCount,
        status: l.status,
        dueReminderSentAt: l.dueReminderSentAt ?? null,
        overdueNotifiedAt: l.overdueNotifiedAt ?? null,
      });
      row = await repo.save(row);
    } else {
      // Ensure status/dates remain consistent if row exists (do not create duplicates; only safe corrections)
      const needsUpdate =
        row.status !== l.status ||
        (row.returnDate ?? null) !== (l.returnDate ?? null) ||
        row.renewalCount !== l.renewalCount;
      if (needsUpdate) {
        await repo.update({ id: row.id }, {
          status: l.status,
          returnDate: l.returnDate,
          renewalCount: l.renewalCount,
          dueReminderSentAt: l.dueReminderSentAt ?? null,
          overdueNotifiedAt: l.overdueNotifiedAt ?? null,
        });
        row = (await repo.findOneBy({ id: row.id }))!;
      }
    }
    map.set(l.key, row);
  }
  return map;
}

async function reconcileBookAvailability(ds: DataSource): Promise<void> {
  // availableCopies = totalCopies - active/overdue loans count. Clamp to [0,total].
  await ds.query(`
    UPDATE books b
    SET available_copies = GREATEST(0, LEAST(b.total_copies,
      b.total_copies - COALESCE((
        SELECT COUNT(*)::int FROM loans l
        WHERE l.book_id = b.id AND l.status IN ('ACTIVE','OVERDUE')
      ), 0)
    ))
  `);
}

async function ensureReservations(ds: DataSource, loansByKey: Map<string, Loan>): Promise<{ created: number; existing: number }> {
  const repo = ds.getRepository(Reservation);
  const users = ds.getRepository(User);
  const books = ds.getRepository(Book);
  let created = 0;
  let existing = 0;

  for (const r of RESERVATIONS) {
    const member = await users.findOneBy({ email: r.memberEmail.toLowerCase() });
    const book = await books.findOneBy({ isbn: normalizeIsbn(r.bookIsbn) });
    if (!member || !book) throw new Error(`Reservation ${r.key}: missing member/book`);
    const loan = r.fulfilledLoanKey ? loansByKey.get(r.fulfilledLoanKey) ?? null : null;

    // Idempotency: same member, book, reservedAt (exact) or same key characteristics
    const found = await repo
      .createQueryBuilder("r")
      .where("r.member_id = :memberId", { memberId: member.id })
      .andWhere("r.book_id = :bookId", { bookId: book.id })
      .andWhere("r.reserved_at = :reservedAt", { reservedAt: r.reservedAt })
      .getOne();

    if (found) {
      existing++;
      // Safe alignment: ensure fulfilled loan link / status match seed when appropriate
      const patch: Partial<Reservation> = {};
      if (found.status !== r.status) patch.status = r.status;
      const desiredExpires = r.expiresAt ? new Date(r.expiresAt) : null;
      const foundExpires = found.expiresAt ? found.expiresAt.toISOString() : null;
      const desiredExpiresIso = desiredExpires ? desiredExpires.toISOString() : null;
      if (foundExpires !== desiredExpiresIso) patch.expiresAt = desiredExpires;
      const desiredLoanId = loan?.id ?? null;
      if ((found.loanId ?? null) !== desiredLoanId) patch.loanId = desiredLoanId;
      if (Object.keys(patch).length > 0) {
        await repo.update({ id: found.id }, patch as any);
      }
      continue;
    }

    // Guard: if an open reservation for same member/book exists with different timestamp (shouldn't for our data), skip to respect unique partial index.
    if (r.status === ReservationStatus.PENDING || r.status === ReservationStatus.READY) {
      const openExists = await repo
        .createQueryBuilder("r")
        .where("r.member_id = :memberId", { memberId: member.id })
        .andWhere("r.book_id = :bookId", { bookId: book.id })
        .andWhere("r.status IN (:...statuses)", { statuses: [ReservationStatus.PENDING, ReservationStatus.READY] })
        .getOne();
      if (openExists) { existing++; continue; }
    }

    const row = repo.create({
      bookId: book.id,
      memberId: member.id,
      reservedAt: new Date(r.reservedAt),
      expiresAt: r.expiresAt ? new Date(r.expiresAt) : null,
      status: r.status,
      loanId: loan?.id ?? null,
    });
    await repo.save(row);
    created++;
  }
  return { created, existing };
}

async function ensureFines(ds: DataSource, loansByKey: Map<string, Loan>): Promise<{ created: number; existing: number }> {
  const repo = ds.getRepository(Fine);
  const users = ds.getRepository(User);
  let created = 0;
  let existing = 0;

  for (const f of FINES) {
    const loan = loansByKey.get(f.loanKey);
    if (!loan) throw new Error(`Fine: loan key not found ${f.loanKey}`);
    const member = await users.findOneBy({ email: f.memberEmail.toLowerCase() });
    if (!member) throw new Error(`Fine: member not found ${f.memberEmail}`);
    const collector = f.collectedByEmail ? await users.findOneBy({ email: f.collectedByEmail.toLowerCase() }) : null;
    const waiver = f.waivedByEmail ? await users.findOneBy({ email: f.waivedByEmail.toLowerCase() }) : null;

    const found = await repo.findOneBy({ loanId: loan.id });
    if (found) {
      existing++;
      // keep consistent (no duplicates). Only update if obviously missing status alignment.
      const patch: Partial<Fine> = {};
      if (found.status !== f.status) patch.status = f.status;
      if ((found.paidAt?.toISOString() ?? null) !== (f.paidAt ?? null)) patch.paidAt = f.paidAt ? new Date(f.paidAt) : null;
      if ((found.waivedAt?.toISOString() ?? null) !== (f.waivedAt ?? null)) patch.waivedAt = f.waivedAt ? new Date(f.waivedAt) : null;
      if ((found.collectedById ?? null) !== (collector?.id ?? null)) patch.collectedById = collector?.id ?? null;
      if ((found.waivedById ?? null) !== (waiver?.id ?? null)) patch.waivedById = waiver?.id ?? null;
      if ((found.waiverReason ?? null) !== (f.waiverReason ?? null)) patch.waiverReason = f.waiverReason;
      if (found.amount !== f.amount) patch.amount = f.amount;
      if (found.reason !== f.reason) patch.reason = f.reason;
      if (Object.keys(patch).length > 0) await repo.update({ id: found.id }, patch as any);
      continue;
    }

    await repo.save(repo.create({
      loanId: loan.id,
      memberId: member.id,
      amount: f.amount,
      reason: f.reason,
      status: f.status,
      paidAt: f.paidAt ? new Date(f.paidAt) : null,
      collectedById: collector?.id ?? null,
      waivedAt: f.waivedAt ? new Date(f.waivedAt) : null,
      waivedById: waiver?.id ?? null,
      waiverReason: f.waiverReason,
    }));
    created++;
  }
  return { created, existing };
}

async function ensureNotifications(ds: DataSource): Promise<{ created: number; existing: number }> {
  const repo = ds.getRepository(Notification);
  const users = ds.getRepository(User);
  let created = 0;
  let existing = 0;

  for (const n of NOTIFICATIONS) {
    const user = await users.findOneBy({ email: n.userEmail.toLowerCase() });
    if (!user) throw new Error(`Notification ${n.key}: user not found ${n.userEmail}`);
    const createdAt = new Date(n.createdAt);
    // Deterministic idempotency: same user, type, message, createdAt
    const found = await repo
      .createQueryBuilder("n")
      .where("n.user_id = :userId", { userId: user.id })
      .andWhere("n.type = :type", { type: n.type })
      .andWhere("n.message = :message", { message: n.message })
      .andWhere("n.created_at = :createdAt", { createdAt })
      .getOne();
    if (found) { existing++; continue; }

    await repo.insert({
      userId: user.id,
      type: n.type,
      message: n.message,
      link: n.link,
      isRead: n.isRead,
      createdAt,
    });
    created++;
  }
  return { created, existing };
}

async function ensureAuditLogs(ds: DataSource, loansByKey: Map<string, Loan>): Promise<{ created: number; existing: number }> {
  const repo = ds.getRepository(AuditLog);
  const users = ds.getRepository(User);
  const books = ds.getRepository(Book);
  const fines = ds.getRepository(Fine);
  let created = 0;
  let existing = 0;

  for (const a of AUDIT_LOGS) {
    const actor = await users.findOneBy({ email: a.actorEmail.toLowerCase() });
    if (!actor) throw new Error(`Audit ${a.key}: actor not found ${a.actorEmail}`);
    let entityId: number | null = null;
    if (a.entityIdLookup) {
      if (a.entityIdLookup.kind === "loan") entityId = loansByKey.get(a.entityIdLookup.ref)?.id ?? null;
      if (a.entityIdLookup.kind === "user") entityId = (await users.findOneBy({ email: a.entityIdLookup.ref.toLowerCase() }))?.id ?? null;
      if (a.entityIdLookup.kind === "book") entityId = (await books.findOneBy({ isbn: normalizeIsbn(a.entityIdLookup.ref) }))?.id ?? null;
      if (a.entityIdLookup.kind === "fine") {
        const loan = loansByKey.get(a.entityIdLookup.ref);
        entityId = loan ? (await fines.findOneBy({ loanId: loan.id }))?.id ?? null : null;
      }
    }

    const createdAt = new Date(a.createdAt);
    // Idempotency: look for existing row with same seedKey in details
    const found = await ds.query(
      `SELECT id FROM audit_logs WHERE action = $1 AND actor_id = $2 AND entity_type = $3 AND created_at = $4 AND details->>'seedKey' = $5 LIMIT 1`,
      [a.action, actor.id, a.entityType, createdAt, a.key],
    );
    if (Array.isArray(found) && found.length > 0) { existing++; continue; }

    await repo.insert({
      action: a.action,
      actorId: actor.id,
      entityType: a.entityType,
      entityId,
      details: a.details as any,
      createdAt,
    });
    created++;
  }
  return { created, existing };
}

async function ensurePasswordResetTokens(ds: DataSource): Promise<{ created: number; existing: number }> {
  const repo = ds.getRepository(PasswordResetToken);
  const users = ds.getRepository(User);
  let created = 0;
  let existing = 0;

  const seeds = [
    { email: "member2@library.local", raw: "seed-reset-used-member2", expiresAt: isoDaysAgo(10, 10, 0), usedAt: isoDaysAgo(10, 11, 0) },
    { email: "pending@library.local", raw: "seed-reset-expired-pending", expiresAt: isoDaysAgo(5, 10, 0), usedAt: null },
    { email: "hana.youssef@library.local", raw: "seed-reset-active-hana", expiresAt: isoDaysAgo(-2, 10, 0), usedAt: null },
  ];

  for (const s of seeds) {
    const user = await users.findOneBy({ email: s.email.toLowerCase() });
    if (!user) throw new Error(`PasswordResetToken: user not found ${s.email}`);
    const tokenHash = sha256(s.raw);
    const found = await repo.findOneBy({ tokenHash });
    if (found) { existing++; continue; }
    await repo.insert({
      userId: user.id,
      tokenHash,
      expiresAt: new Date(s.expiresAt),
      usedAt: s.usedAt ? new Date(s.usedAt) : null,
    });
    created++;
  }
  return { created, existing };
}

async function ensureMaintenanceDailyRun(ds: DataSource): Promise<{ created: number; existing: number }> {
  const repo = ds.getRepository(MaintenanceDailyRun);
  const runDate = dateDaysAgo(1); // yesterday in seed "now" context
  const exists = await repo.findOneBy({ runDate });
  if (exists) return { created: 0, existing: 1 };
  await repo.insert({ runDate, completedAt: new Date(isoDaysAgo(1, 2, 0)) });
  return { created: 1, existing: 0 };
}

export async function seedComprehensive(dataSource: DataSource): Promise<void> {
  assertSeedDataValid();

  // Users / catalogue
  const users = await ensureUsers(dataSource);
  const categoryIds = await ensureCategories(dataSource);
  const authorIds = await ensureAuthors(dataSource);
  const books = await ensureBooks(dataSource, categoryIds, authorIds);

  // Operational data
  const loansByKey = await ensureLoans(dataSource);
  await reconcileBookAvailability(dataSource);
  const reservations = await ensureReservations(dataSource, loansByKey);
  const fines = await ensureFines(dataSource, loansByKey);
  const notifications = await ensureNotifications(dataSource);
  const auditLogs = await ensureAuditLogs(dataSource, loansByKey);
  const resetTokens = await ensurePasswordResetTokens(dataSource);
  const maintenance = await ensureMaintenanceDailyRun(dataSource);

  // Final reconciliation (in case reservations/other logic affected nothing; keeps books consistent)
  await reconcileBookAvailability(dataSource);

  console.log(
    [
      `Comprehensive seed:`,
      `users +${users.created} (existing ${users.existing})`,
      `categories ${categoryIds.size}`,
      `authors ${authorIds.size}`,
      `books +${books.created} (existing ${books.existing})`,
      `loans ${loansByKey.size}`,
      `reservations +${reservations.created} (existing ${reservations.existing})`,
      `fines +${fines.created} (existing ${fines.existing})`,
      `notifications +${notifications.created} (existing ${notifications.existing})`,
      `auditLogs +${auditLogs.created} (existing ${auditLogs.existing})`,
      `passwordResetTokens +${resetTokens.created} (existing ${resetTokens.existing})`,
      `maintenanceDailyRuns +${maintenance.created} (existing ${maintenance.existing})`,
    ].join(" | "),
  );
}
