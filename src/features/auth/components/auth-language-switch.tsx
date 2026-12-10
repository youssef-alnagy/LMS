"use client";

import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/navigation";

/** Switches ar ↔ en while keeping the current path and query string. */
export function AuthLanguageSwitch() {
  const t = useTranslations("auth.layout");
  const locale = useLocale();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const target = locale === "ar" ? "en" : "ar";
  const query = Object.fromEntries(searchParams.entries());

  return (
    <Link
      href={{ pathname, query }}
      locale={target}
      hrefLang={target}
      aria-label={t("switchLanguage")}
      className="inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Languages className="size-4" aria-hidden />
      <span lang={target}>{t("switchTo")}</span>
    </Link>
  );
}
