"use client";

import { useFormatter } from "next-intl";

/** "5 minutes ago" in the active locale; the exact instant is in the tooltip and `dateTime`. */
export function RelativeTime({ value, className }: { value: string; className?: string }) {
  const format = useFormatter();
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return (
    <time
      dateTime={date.toISOString()}
      title={format.dateTime(date, { dateStyle: "medium", timeStyle: "short" })}
      className={className}
    >
      {format.relativeTime(date, new Date())}
    </time>
  );
}
