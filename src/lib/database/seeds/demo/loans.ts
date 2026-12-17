/**
 * Demo loans from data/05-loans.json. `planLoans` works out each loan's dates, status and fine the
 * way the services do, and checks that the app would have allowed it on its issue date; `insertLoans`
 * writes them.
 */
import { FineStatus, LoanStatus } from "@/enums";
import type { Book } from "@/features/books/server/book.entity";
import { fineAmount, isChargeable } from "@/features/fines/fine.rules";
import {
  DUE_REMINDER_DAYS,
  dueDateFor,
  overdueDays,
  renewedDueDate,
} from "@/features/loans/loan.rules";
import { Loan } from "@/features/loans/server/loan.entity";
import type { User } from "@/features/users/server/user.entity";
import { addDays, daysBetween } from "@/lib/dates";
import { FINES, LOANS } from "./data";
import { at, type CirculationContext, daysAgo } from "./helpers";
import type { DemoFine, DemoLoan } from "./types";

export interface PlannedLoan {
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

export async function planLoans(ctx: CirculationContext): Promise<PlannedLoan[]> {
  const { policy, today } = ctx;
  const fines = new Map(FINES.map((f) => [f.loan, f]));
  const loans: PlannedLoan[] = [];
  for (const seed of LOANS) {
    const renewals = seed.renewals ?? 0;
    if (renewals > policy.maxRenewals)
      throw new Error(`Loan ${seed.key}: more renewals than the policy allows`);
    const issueDate = daysAgo(ctx, seed.issuedDaysAgo);
    const originalDueDate = dueDateFor(issueDate, policy.loanPeriodDays);
    let dueDate = originalDueDate;
    for (let i = 0; i < renewals; i++) dueDate = renewedDueDate(dueDate, policy.loanPeriodDays);
    const returnDate =
      seed.returnedDaysAgo === undefined ? null : daysAgo(ctx, seed.returnedDaysAgo);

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
    if (chargeable !== (fine !== undefined))
      throw new Error(
        `Loan ${seed.key}: 06-fines.json must have a fine exactly when it came back late`,
      );

    // What the daily job would already have sent by today: the due-soon reminder from
    // DUE_REMINDER_DAYS before the due date (never before the loan itself), the overdue notice the
    // day after it.
    const reminderDate = addDays(dueDate, -DUE_REMINDER_DAYS);
    const dueReminderSentAt =
      returnDate === null && daysBetween(reminderDate, today) >= 0
        ? daysBetween(issueDate, reminderDate) > 0
          ? at(reminderDate, 8)
          : at(issueDate, 11)
        : null;

    loans.push({
      seed,
      fine,
      book: await ctx.book(seed.isbn),
      member: await ctx.user(seed.member),
      issuer: await ctx.user(seed.issuedBy),
      issueDate,
      dueDate,
      originalDueDate,
      returnDate,
      status,
      dueReminderSentAt,
      overdueNotifiedAt: overdue ? at(addDays(dueDate, 1), 8) : null,
      daysLate,
      fineAmount: chargeable ? amount : null,
    });
  }

  // checkIssue, as of each loan's issue date: no unpaid fine, under the loan limit, a copy free.
  const outOn = (l: PlannedLoan, date: string) =>
    daysBetween(l.issueDate, date) >= 0 && (!l.returnDate || daysBetween(date, l.returnDate) > 0);
  for (const loan of loans) {
    const sameMember = loans.filter((l) => l.member.id === loan.member.id);
    const unpaid = sameMember.find(
      (l) =>
        l.fine?.status === FineStatus.UNPAID &&
        l.returnDate &&
        daysBetween(l.returnDate, loan.issueDate) >= 0,
    );
    if (unpaid)
      throw new Error(`Loan ${loan.seed.key}: issued while ${unpaid.seed.key}'s fine was unpaid`);
    const out = loans.filter((l) => l !== loan && outOn(l, loan.issueDate));
    if (out.filter((l) => l.member.id === loan.member.id).length >= policy.maxActiveLoans)
      throw new Error(`Loan ${loan.seed.key}: the member was at the loan limit`);
    if (out.some((l) => l.member.id === loan.member.id && l.book.id === loan.book.id))
      throw new Error(`Loan ${loan.seed.key}: the member already had this book`);
    if (out.filter((l) => l.book.id === loan.book.id).length >= loan.book.totalCopies)
      throw new Error(`Loan ${loan.seed.key}: no copy of ${loan.book.isbn} was free`);
  }
  return loans;
}

/** Writes the loans; returns each loan key's id. */
export async function insertLoans(
  ctx: CirculationContext,
  loans: PlannedLoan[],
): Promise<Map<string, number>> {
  const repo = ctx.manager.getRepository(Loan);
  const ids = new Map<string, number>();
  for (const loan of loans) {
    const row = await repo.save(
      repo.create({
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
    ids.set(loan.seed.key, row.id);
  }
  return ids;
}
