import "server-only";
import { markOverdueLoans, sendDueReminders, type OverdueResult } from "@/features/loans/server/loan.jobs";
import { expireReservationHolds } from "@/features/reservations/server/reservation.jobs";
import type { MaintenanceResult } from "@/features/maintenance/maintenance.types";
import { getDataSource } from "@/lib/database/database";

/** Namespace/key pair of the session-level advisory lock that serialises maintenance runs (D-03). */
export const MAINTENANCE_LOCK: readonly [number, number] = [7002, 1];

export interface MaintenanceJobs {
  markOverdueLoans: () => Promise<OverdueResult>;
  sendDueReminders: () => Promise<number>;
  expireReservationHolds: () => Promise<number>;
}

const defaultJobs: MaintenanceJobs = { markOverdueLoans, sendDueReminders, expireReservationHolds };

/**
 * Runs the three idempotent jobs (ARCHITECTURE §8) under `pg_try_advisory_lock`, held on one
 * dedicated connection for the whole run and released in `finally`. If another process (or tick)
 * holds the lock the run is skipped and `ran` is false. The jobs run in order overdue → reminders →
 * holds; one failing job is logged and does not stop the others, and the first failure is rethrown
 * once all of them have had their turn.
 */
export async function runMaintenance(jobs: MaintenanceJobs = defaultJobs): Promise<MaintenanceResult> {
  const startedAt = new Date();
  const dataSource = await getDataSource();
  const runner = dataSource.createQueryRunner();
  await runner.connect();
  let locked = false;
  try {
    const [row] = (await runner.query("SELECT pg_try_advisory_lock($1, $2) AS locked", [...MAINTENANCE_LOCK])) as {
      locked: boolean;
    }[];
    locked = row?.locked === true;
    if (!locked) {
      return {
        ran: false,
        overdueMarked: 0,
        overdueNotified: 0,
        dueRemindersSent: 0,
        holdsExpired: 0,
        startedAt: startedAt.toISOString(),
        finishedAt: new Date().toISOString(),
      };
    }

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
      ran: true,
      overdueMarked: overdue.marked,
      overdueNotified: overdue.notified,
      dueRemindersSent: reminders,
      holdsExpired: holds,
      startedAt: startedAt.toISOString(),
      finishedAt: new Date().toISOString(),
    };
  } finally {
    try {
      if (locked) await runner.query("SELECT pg_advisory_unlock($1, $2)", [...MAINTENANCE_LOCK]);
    } finally {
      await runner.release();
    }
  }
}
