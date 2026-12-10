import "server-only";
import { calendarDateIn } from "@/lib/dates";
import { env } from "@/lib/config/env";

/**
 * The library's "today" as a `YYYY-MM-DD` calendar date in `LIBRARY_TIMEZONE` (D-10). Always read
 * the clock through here so tests can control it with `vi.useFakeTimers({ toFake: ["Date"] })`.
 */
export function libraryToday(now: Date = new Date()): string {
  return calendarDateIn(env.libraryTimezone, now);
}
