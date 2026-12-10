import { LoanStatus } from "@/enums";
import { addDays, daysBetween } from "@/lib/dates";

/** Pure circulation rules (API_DESIGN §7, DATABASE_DESIGN §6). Client-safe; unit tested. */

/** BR-11 / D-14: "due soon" reminder offset in days (not a policy setting). */
export const DUE_REMINDER_DAYS = 2;

export interface LoanPolicy {
  loanPeriodDays: number;
  maxActiveLoans: number;
  maxRenewals: number;
}

/** FR-22: due date = issue date + loan period. */
export function dueDateFor(issueDate: string, loanPeriodDays: number): string {
  return addDays(issueDate, loanPeriodDays);
}

/** A loan is overdue when today is after its due date and it is not returned (FR-26). */
export function isOverdue(loan: { dueDate: string; returnDate: string | null }, today: string): boolean {
  return loan.returnDate === null && daysBetween(loan.dueDate, today) > 0;
}

/** Whole days late at return; 0 when on time or early. */
export function overdueDays(dueDate: string, returnDate: string): number {
  return Math.max(0, daysBetween(dueDate, returnDate));
}

/** Due-soon window for reminders (D-14): today ≤ due ≤ today + DUE_REMINDER_DAYS. */
export function isDueSoon(dueDate: string, today: string): boolean {
  const days = daysBetween(today, dueDate);
  return days >= 0 && days <= DUE_REMINDER_DAYS;
}

export type IssueRefusal =
  | "MEMBER_NOT_ACTIVE"
  | "LOAN_LIMIT_REACHED"
  | "MEMBER_HAS_UNPAID_FINES"
  | "BOOK_ARCHIVED"
  | "NO_COPY_AVAILABLE";

export interface IssueCheckInput {
  memberActive: boolean;
  /** ACTIVE + OVERDUE loans of the member. */
  openLoans: number;
  hasUnpaidFines: boolean;
  bookArchived: boolean;
  availableCopies: number;
  /** The member holds a READY reservation for this book (takes precedence, API_DESIGN §7). */
  memberHasReadyHold: boolean;
  maxActiveLoans: number;
}

/** Issue rules in the documented order (API_DESIGN §7 steps 1–5). Returns null when allowed. */
export function checkIssue(input: IssueCheckInput): IssueRefusal | null {
  if (!input.memberActive) return "MEMBER_NOT_ACTIVE";
  if (input.openLoans >= input.maxActiveLoans) return "LOAN_LIMIT_REACHED";
  if (input.hasUnpaidFines) return "MEMBER_HAS_UNPAID_FINES";
  if (input.bookArchived) return "BOOK_ARCHIVED";
  if (!input.memberHasReadyHold && input.availableCopies <= 0) return "NO_COPY_AVAILABLE";
  return null;
}

export type RenewRefusal =
  | "LOAN_NOT_ACTIVE"
  | "LOAN_OVERDUE"
  | "RENEWAL_LIMIT_REACHED"
  | "BOOK_RESERVED_BY_OTHER"
  | "MEMBER_NOT_ACTIVE";

export interface RenewCheckInput {
  status: LoanStatus;
  dueDate: string;
  renewalCount: number;
  maxRenewals: number;
  today: string;
  /** Another member has a PENDING or READY reservation for the book (BR-04). */
  reservedByOther: boolean;
  memberActive: boolean;
}

/** FR-25, BR-03, BR-04, D-25. Returns null when the loan may be renewed. */
export function checkRenew(input: RenewCheckInput): RenewRefusal | null {
  if (input.status === LoanStatus.RETURNED) return "LOAN_NOT_ACTIVE";
  if (input.status === LoanStatus.OVERDUE || daysBetween(input.dueDate, input.today) > 0) return "LOAN_OVERDUE";
  if (input.renewalCount >= input.maxRenewals) return "RENEWAL_LIMIT_REACHED";
  if (input.reservedByOther) return "BOOK_RESERVED_BY_OTHER";
  if (!input.memberActive) return "MEMBER_NOT_ACTIVE";
  return null;
}

/** BR-03: renewal extends the current due date by one loan period. */
export function renewedDueDate(dueDate: string, loanPeriodDays: number): string {
  return addDays(dueDate, loanPeriodDays);
}
