import "server-only";
import { env } from "@/lib/config/env";
import { calendarDateIn } from "@/lib/dates";
import { runDailyMaintenance } from "./run-maintenance";

/** How often the scheduler checks whether today's run is due. Cheap: no database access once done. */
export const CHECK_INTERVAL_MS = 60_000;

const globalForScheduler = globalThis as unknown as { __lmsMaintenanceTimer?: ReturnType<typeof setInterval> };

let running = false;
/** Library date whose daily run is known to be recorded (COMPLETED or ALREADY_DONE). */
let doneDate: string | null = null;

/**
 * One check (D-49). The daily run belongs to the library calendar date (`LIBRARY_TIMEZONE`, default
 * Africa/Cairo), so the first check after 00:00 runs it. A day already recorded in the database is never
 * run again, so restarts during the day do nothing; a day whose midnight was missed (server offline) is
 * run once at the first check after start-up. Never throws: a failure is retried at the next check.
 */
export async function maintenanceCheck(now: Date = new Date()): Promise<void> {
  const today = calendarDateIn(env.libraryTimezone, now);
  if (running || doneDate === today) return;
  running = true;
  try {
    const outcome = await runDailyMaintenance(today);
    if (outcome !== "LOCKED") doneDate = today;
  } catch (error) {
    const reason =
      error instanceof Error ? error.message || (error as { code?: string }).code || error.name : String(error);
    console.error("[jobs] daily maintenance failed; will retry at the next check:", reason);
  } finally {
    running = false;
  }
}

/**
 * D-49: in-process daily scheduler. Nothing runs at start-up: the first check happens one interval later.
 * Re-registration (hot reload) replaces the old timer. A no-op when `JOBS_ENABLED` is false or under test.
 */
export function startMaintenanceScheduler(): void {
  if (!env.jobs.enabled || env.isTest) return;
  if (globalForScheduler.__lmsMaintenanceTimer) clearInterval(globalForScheduler.__lmsMaintenanceTimer);
  const timer = setInterval(() => void maintenanceCheck(), CHECK_INTERVAL_MS);
  timer.unref();
  globalForScheduler.__lmsMaintenanceTimer = timer;
}
