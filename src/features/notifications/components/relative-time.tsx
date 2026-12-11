"use client";

import { useFormatter } from "next-intl";
import { useDateTimeFormatter } from "@/components/shared/date-text";

/** "5 minutes ago" in the active locale; the exact instant is in the tooltip and `dateTime`. */
export function RelativeTime({ value, className }: { value: string; className?: string }) {
  const format = useFormatter();
  const formatDateTime = useDateTimeFormatter();
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return (
    <time
      dateTime={date.toISOString()}
      title={formatDateTime(date)}
      className={className}
      // "5 minutes ago" depends on the moment of rendering, which differs between server and browser.
      suppressHydrationWarning
    >
      {format.relativeTime(date, new Date())}
    </time>
  );
}
