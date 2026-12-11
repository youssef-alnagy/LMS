"use client";

import { useFormatter, useTranslations } from "next-intl";

const PLAIN_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Engines disagree on no-break spaces inside formatted dates (Safari writes "4:00\u00a0م", Node "4:00 م"),
 * and any difference breaks hydration of server-rendered text, so they become plain spaces.
 */
const plainSpaces = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");

/**
 * A calendar date ("YYYY-MM-DD", e.g. a due date). Formatted as a plain date in UTC so it can never
 * shift a day in any browser timezone (D-10).
 */
export function DateText({ value, className }: { value: string | null | undefined; className?: string }) {
  const format = useFormatter();
  const t = useTranslations("format");
  if (!value || !PLAIN_DATE.test(value)) return <span className={className}>{t("notSet")}</span>;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    <time dateTime={value} className={className}>
      {plainSpaces(format.dateTime(date, { dateStyle: "medium", timeZone: "UTC" }))}
    </time>
  );
}

/**
 * Formats an instant as "date, time" in the library timezone. The date and the time are formatted
 * separately and joined by a translated pattern: a combined `dateStyle` + `timeStyle` differs between
 * engines (Safari writes "Dec 11, 2026 at 4:00 PM", Node "Dec 11, 2026, 4:00 PM"), which breaks
 * hydration of server-rendered pages.
 */
export function useDateTimeFormatter(): (date: Date) => string {
  const format = useFormatter();
  const t = useTranslations("format");
  return (date) =>
    t("dateTime", {
      date: plainSpaces(format.dateTime(date, { dateStyle: "medium" })),
      time: plainSpaces(format.dateTime(date, { timeStyle: "short" })),
    });
}

/** An instant (ISO timestamp), shown in the library timezone configured for next-intl. `dateOnly` drops the time. */
export function DateTimeText({
  value,
  className,
  dateOnly = false,
}: {
  value: string | null | undefined;
  className?: string;
  dateOnly?: boolean;
}) {
  const format = useFormatter();
  const formatDateTime = useDateTimeFormatter();
  const t = useTranslations("format");
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return <span className={className}>{t("notSet")}</span>;
  return (
    <time dateTime={date.toISOString()} className={className}>
      {dateOnly ? plainSpaces(format.dateTime(date, { dateStyle: "medium" })) : formatDateTime(date)}
    </time>
  );
}
