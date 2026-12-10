/**
 * Calendar-date helpers (DATABASE_DESIGN §6, D-10). Dates are `YYYY-MM-DD` strings in the
 * library timezone; arithmetic is done on UTC midnights so DST never shifts a day.
 * Client-safe and pure: the timezone is always passed in.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Today's calendar date in `timeZone` (e.g. "Africa/Cairo"). */
export function calendarDateIn(timeZone: string, now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function toUtcMs(date: string): number {
  const ms = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(ms) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Invalid calendar date: ${date}`);
  return ms;
}

export function addDays(date: string, days: number): string {
  return new Date(toUtcMs(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);
}
