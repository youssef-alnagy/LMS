import "server-only";
import { markOverdueLoans, sendDueReminders, type OverdueResult } from "@/features/loans/server/loan.jobs";
import { expireReservationHolds } from "@/features/reservations/server/reservation.jobs";
import type { MaintenanceResult } from "@/features/maintenance/maintenance.types";
import type { QueryRunner } from "typeorm";
import { getDataSource } from "@/lib/database/database";

/** Namespace/key pair of the session-level advisory lock that serialises maintenance runs (D-03). */
export const MAINTENANCE_LOCK: readonly [number, number] = [7002, 1];

export interface MaintenanceJobs {
  markOverdueLoans: () => Promise<OverdueResult>;
  sendDueReminders: () => Promise<number>;
  expireReservationHolds: () => Promise<number>;
}

const defaultJobs: MaintenanceJobs = { markOverdueLoans, sendDueReminders, expireReservationHolds };

const EMPTY_COUNTS = { overdueMarked: 0, overdueNotified: 0, dueRemindersSent: 0, holdsExpired: 0 };

/**
 * Runs the three idempotent jobs in order overdue → reminders → holds. One failing job is logged and
 * does not stop the others; the first failure is rethrown once all of them have had their turn.
 */
async function runJobs(jobs: MaintenanceJobs): Promise<typeof EMPTY_COUNTS> {
  const failures: unknown[] = [];
  const attempt = async <T>(name: string, job: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await job();
    } catch (error) {
      console.error(`[jobs] ${name} failed`, error);
      failures.push(error);
      return fallback;
    }
  };
  const overdue = await attempt("markOverdueLoans", jobs.markOverdueLoans, { marked: 0, notified: 0 });
  const reminders = await attempt("sendDueReminders", jobs.sendDueReminders, 0);
  const holds = await attempt("expireReservationHolds", jobs.expireReservationHolds, 0);
  if (failures.length > 0) throw failures[0];
  return {
    overdueMarked: overdue.marked,
    overdueNotified: overdue.notified,
    dueRemindersSent: reminders,
    holdsExpired: holds,
  };
}

/**
 * Runs `work` holding the maintenance advisory lock (`pg_try_advisory_lock`) on one dedicated
 * connection, released in `finally`. Returns `null` without running when another process holds it.
 */
async function withMaintenanceLock<T>(work: (runner: QueryRunner) => Promise<T>): Promise<T | null> {
  const dataSource = await getDataSource();
  const runner = dataSource.createQueryRunner();
  await runner.connect();
  let locked = false;
  try {
    const [row] = (await runner.query("SELECT pg_try_advisory_lock($1, $2) AS locked", [...MAINTENANCE_LOCK])) as {
      locked: boolean;
    }[];
    locked = row?.locked === true;
    if (!locked) return null;
    return await work(runner);
  } finally {
    try {
      if (locked) await runner.query("SELECT pg_advisory_unlock($1, $2)", [...MAINTENANCE_LOCK]);
    } finally {
      await runner.release();
    }
  }
}

/**
 * Manual run (admin button or `POST /api/admin/jobs/run`): runs the jobs now under the lock. It does not
 * touch the daily run log, so it never counts as (or blocks) the scheduled run of the day. `ran` is
 * false when another run holds the lock.
 */
export async function runMaintenance(jobs: MaintenanceJobs = defaultJobs): Promise<MaintenanceResult> {
  const startedAt = new Date().toISOString();
  const counts = await withMaintenanceLock(() => runJobs(jobs));
  return { ran: counts !== null, ...(counts ?? EMPTY_COUNTS), startedAt, finishedAt: new Date().toISOString() };
}

export type DailyRunOutcome = "COMPLETED" | "ALREADY_DONE" | "LOCKED";

/**
 * D-49: the scheduled run for one library day (`YYYY-MM-DD`, library timezone). Under the lock it checks
 * `maintenance_daily_runs`; a recorded day is never run again (restarts, other instances). After the
 * jobs succeed the day is recorded. If a job fails the day stays unrecorded and the error is rethrown,
 * so the scheduler retries it.
 */
export async function runDailyMaintenance(
  runDate: string,
  jobs: MaintenanceJobs = defaultJobs,
): Promise<DailyRunOutcome> {
  const outcome = await withMaintenanceLock(async (runner): Promise<DailyRunOutcome> => {
    const done = (await runner.query("SELECT 1 FROM maintenance_daily_runs WHERE run_date = $1", [runDate])) as unknown[];
    if (done.length > 0) return "ALREADY_DONE";
    const counts = await runJobs(jobs);
    await runner.query("INSERT INTO maintenance_daily_runs (run_date) VALUES ($1)", [runDate]);
    console.info(`[jobs] daily maintenance for ${runDate} completed`, counts);
    return "COMPLETED";
  });
  return outcome ?? "LOCKED";
}
