import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { CLIENT_BASE_FILES, type MessageFile, pickMessages } from "./messages";
import type { AppLocale } from "./routing";

/**
 * Gives the Client Components below it the shared `common` messages plus the feature files listed.
 * next-intl providers do not merge: a nested scope replaces its parent's messages, so a page scope
 * lists every file its own client tree needs (layouts list what their shell needs).
 */
export async function IntlScope({ files, children }: { files: readonly MessageFile[]; children: ReactNode }) {
  const locale = (await getLocale()) as AppLocale;
  return (
    <NextIntlClientProvider messages={pickMessages(locale, [...CLIENT_BASE_FILES, ...files])}>
      {children}
    </NextIntlClientProvider>
  );
}
