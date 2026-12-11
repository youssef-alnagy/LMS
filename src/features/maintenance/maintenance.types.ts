/** Result of one maintenance run (POST /api/admin/jobs/run). */
export interface MaintenanceResult {
  /** False when another process held the advisory lock, so nothing ran. */
  ran: boolean;
  overdueMarked: number;
  overdueNotified: number;
  dueRemindersSent: number;
  holdsExpired: number;
  startedAt: string;
  finishedAt: string;
}
