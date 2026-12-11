import "server-only";
import { env } from "@/lib/config/env";
import { runMaintenance } from "./run-maintenance";

const globalForScheduler = globalThis as unknown as { __lmsMaintenanceTimer?: ReturnType<typeof setInterval> };

let running = false;

/** One tick: never throws (a down database or SMTP server is retried at the next tick). */
export async function maintenanceTick(): Promise<void> {
  if (running) return;
  running = true;
  try {
    const result = await runMaintenance();
    if (!result.ran) {
      console.info("[jobs] maintenance skipped: another run holds the lock");
    } else if (result.overdueMarked + result.overdueNotified + result.dueRemindersSent + result.holdsExpired > 0) {
      console.info("[jobs] maintenance", {
        overdueMarked: result.overdueMarked,
        overdueNotified: result.overdueNotified,
        dueRemindersSent: result.dueRemindersSent,
        holdsExpired: result.holdsExpired,
      });
    }
  } catch (error) {
    const reason =
      error instanceof Error
        ? error.message || (error as { code?: string }).code || error.name
        : String(error);
    console.error("[jobs] maintenance run failed; will retry at the next tick:", reason);
  } finally {
    running = false;
  }
}

/**
 * D-03: in-process scheduler. Registers one interval per server process (re-registration on hot
 * reload replaces the old timer) and fires a first run without blocking startup. A no-op when
 * `JOBS_ENABLED` is false or under test.
 */
export function startMaintenanceScheduler(): void {
  if (!env.jobs.enabled || env.isTest) return;
  const intervalMs = Math.max(1, env.jobs.intervalMinutes) * 60_000;
  if (globalForScheduler.__lmsMaintenanceTimer) clearInterval(globalForScheduler.__lmsMaintenanceTimer);
  const timer = setInterval(() => void maintenanceTick(), intervalMs);
  timer.unref();
  globalForScheduler.__lmsMaintenanceTimer = timer;
  void maintenanceTick();
}
