"use client";

import { useFormatter, useTranslations } from "next-intl";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * Displays a money string (e.g. "12.5" → "12.50 EGP"). The value is only normalised to 2 decimals
 * with decimal.js and handed to Intl for locale formatting; no arithmetic happens on floats.
 */
export function MoneyText({ amount, className }: { amount: string; className?: string }) {
  const format = useFormatter();
  const t = useTranslations("format");
  const text = format.number(Number(formatMoney(amount)), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (
    <span className={cn("whitespace-nowrap tabular-nums", className)}>
      {text} {t("currency")}
    </span>
  );
}
