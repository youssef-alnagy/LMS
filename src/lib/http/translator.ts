import "server-only";
import { createTranslator } from "use-intl/core";
import type { AppLocale } from "@/i18n/routing";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

const catalogs = { ar, en } as const;

/** Loosely-typed root translator: keys are often dynamic (`errors.<CODE>`, validation keys). */
export interface ServerTranslator {
  (key: string, values?: Record<string, string | number>): string;
  has: (key: string) => boolean;
}

/** Root translator usable anywhere on the server (API errors, notifications, emails). */
export function serverTranslator(locale: AppLocale): ServerTranslator {
  return createTranslator({ locale, messages: catalogs[locale] }) as unknown as ServerTranslator;
}

/** Translates `key` if it exists, otherwise returns `fallback`. */
export function translateOr(
  t: ServerTranslator,
  key: string,
  fallback: string,
  values?: Record<string, string | number>,
): string {
  return t.has(key) ? t(key, values) : fallback;
}
