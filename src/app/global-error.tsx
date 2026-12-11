"use client";

import { usePathname } from "next/navigation";
import arCommon from "@/messages/ar/common.json";
import enCommon from "@/messages/en/common.json";
import "./globals.css";

/**
 * Last-resort boundary (the locale layout itself failed): no providers are available, so it reads
 * the messages straight from the common files and picks the language from the URL.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const pathname = usePathname() ?? "";
  const locale = pathname.split("/")[1] === "en" ? "en" : "ar";
  const t = (locale === "en" ? enCommon : arCommon).errorPages;
  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <body className="bg-background text-foreground flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-2xl font-semibold">{t.errorTitle}</h1>
        <p className="text-muted-foreground max-w-md text-sm">{t.errorDescription}</p>
        {error.digest ? (
          <p className="text-muted-foreground text-xs tabular-nums">
            {t.errorReference.replace("{digest}", error.digest)}
          </p>
        ) : null}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={reset}
            className="bg-primary text-primary-foreground focus-visible:ring-ring rounded-md px-4 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
          >
            {t.tryAgain}
          </button>
          <a
            href={`/${locale}`}
            className="border-border focus-visible:ring-ring rounded-md border px-4 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
          >
            {t.goHome}
          </a>
        </div>
      </body>
    </html>
  );
}
