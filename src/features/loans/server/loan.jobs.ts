import "server-only";
import { notify } from "@/features/notifications/server/notifications.service";
import { libraryToday } from "@/lib/clock";
import { withTransaction } from "@/lib/database/transaction";
import { addDays } from "@/lib/dates";
import { DUE_REMINDER_DAYS } from "../loan.rules";

/** Loans handled per transaction: small enough to keep locks short, large enough to be cheap. */
const BATCH_SIZE = 50;
const LOAN_LINK = "/my/loans";

interface LoanRow {
  id: number;
  member_id: number;
  title: string;
  due_date: string;
  status: "ACTIVE" | "OVERDUE";
  overdue_notified_at: Date | null;
}

export interface OverdueResult {
  /** Loans switched from ACTIVE to OVERDUE. */
  marked: number;
  /** LOAN_OVERDUE notifications created (once per loan, D-28). */
  notified: number;
}

/**
 * FR-26: ACTIVE loans past their due date become OVERDUE and the member is notified once
 * (`overdue_notified_at`, D-28). Idempotent: a second run finds nothing to do. Works in batches,
 * one transaction each; rows are claimed with `FOR UPDATE SKIP LOCKED`, so a loan being returned
 * at that moment is simply left for the next run. Correctness never depends on this job: every
 * rule compares `due_date` with today directly.
 */
export async function markOverdueLoans(): Promise<OverdueResult> {
  const today = libraryToday();
  const result: OverdueResult = { marked: 0, notified: 0 };
  let lastId = 0;
  for (;;) {
    const batch = await withTransaction(async ({ manager, afterCommit }) => {
      const rows: LoanRow[] = await manager.query(
        `SELECT l.id, l.member_id, b.title, to_char(l.due_date, 'YYYY-MM-DD') AS due_date, l.status, l.overdue_notified_at
           FROM loans l JOIN books b ON b.id = l.book_id
          WHERE l.id > $1 AND l.due_date < $2
            AND (l.status = 'ACTIVE' OR (l.status = 'OVERDUE' AND l.overdue_notified_at IS NULL))
          ORDER BY l.id
          LIMIT $3
            FOR UPDATE OF l SKIP LOCKED`,
        [lastId, today, BATCH_SIZE],
      );
      let marked = 0;
      let notified = 0;
      for (const row of rows) {
        if (row.status === "ACTIVE") {
          await manager.query(`UPDATE loans SET status = 'OVERDUE', updated_at = $2 WHERE id = $1`, [row.id, new Date()]);
          marked += 1;
        }
        if (row.overdue_notified_at === null) {
          await notify(manager, afterCommit, {
            userId: row.member_id,
            type: "LOAN_OVERDUE",
            params: { title: row.title, dueDate: row.due_date },
            link: LOAN_LINK,
          });
          await manager.query(`UPDATE loans SET overdue_notified_at = $2 WHERE id = $1`, [row.id, new Date()]);
          notified += 1;
        }
      }
      return { marked, notified, lastId: rows.at(-1)?.id ?? null, count: rows.length };
    });
    result.marked += batch.marked;
    result.notified += batch.notified;
    if (batch.lastId === null || batch.count < BATCH_SIZE) break;
    lastId = batch.lastId;
  }
  return result;
}

/**
 * BR-11 / D-14: ACTIVE loans due within `DUE_REMINDER_DAYS` (today ≤ due ≤ today + 2) that have not
 * been reminded yet get one LOAN_DUE_SOON. A range rather than an exact day, so a missed run catches
 * up; renewing a loan clears `due_reminder_sent_at`, so the new due date is reminded again.
 * Returns the number of reminders sent. Idempotent and batched like `markOverdueLoans`.
 */
export async function sendDueReminders(): Promise<number> {
  const today = libraryToday();
  const windowEnd = addDays(today, DUE_REMINDER_DAYS);
  let sent = 0;
  let lastId = 0;
  for (;;) {
    const batch = await withTransaction(async ({ manager, afterCommit }) => {
      const rows: LoanRow[] = await manager.query(
        `SELECT l.id, l.member_id, b.title, to_char(l.due_date, 'YYYY-MM-DD') AS due_date, l.status, l.overdue_notified_at
           FROM loans l JOIN books b ON b.id = l.book_id
          WHERE l.id > $1 AND l.status = 'ACTIVE' AND l.due_reminder_sent_at IS NULL
            AND l.due_date >= $2 AND l.due_date <= $3
          ORDER BY l.id
          LIMIT $4
            FOR UPDATE OF l SKIP LOCKED`,
        [lastId, today, windowEnd, BATCH_SIZE],
      );
      for (const row of rows) {
        await notify(manager, afterCommit, {
          userId: row.member_id,
          type: "LOAN_DUE_SOON",
          params: { title: row.title, dueDate: row.due_date },
          link: LOAN_LINK,
        });
        await manager.query(`UPDATE loans SET due_reminder_sent_at = $2 WHERE id = $1`, [row.id, new Date()]);
      }
      return { lastId: rows.at(-1)?.id ?? null, count: rows.length };
    });
    sent += batch.count;
    if (batch.lastId === null || batch.count < BATCH_SIZE) break;
    lastId = batch.lastId;
  }
  return sent;
}
