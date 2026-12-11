"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useDateTimeFormatter } from "@/components/shared/date-text";
import { formatMoney } from "@/lib/money";

/** Plain-text counterparts of `DateText` / `MoneyText`, for toasts and dialog descriptions. */
export function useDisplayFormatters() {
  const format = useFormatter();
  const tf = useTranslations("format");
  const formatDateTime = useDateTimeFormatter();
  return {
    /** Calendar date ("YYYY-MM-DD") shown the same way in every timezone. */
    date(value: string): string {
      return format.dateTime(new Date(`${value}T00:00:00Z`), {
        dateStyle: "medium",
        timeZone: "UTC",
      });
    },
    /** An ISO instant in the configured library timezone. */
    dateTime(value: string): string {
      return formatDateTime(new Date(value));
    },
    money(amount: string): string {
      const text = format.number(Number(formatMoney(amount)), {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      return `${text} ${tf("currency")}`;
    },
  };
}
