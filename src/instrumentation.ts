/**
 * Runs once per server instance (Next.js `register`). Starts the in-process daily maintenance scheduler
 * (D-03, D-49, ARCHITECTURE §8) on the Node.js runtime only. The scheduler itself honours `JOBS_ENABLED`
 * and stays off under test.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startMaintenanceScheduler } = await import("@/lib/jobs/scheduler");
  startMaintenanceScheduler();
}
