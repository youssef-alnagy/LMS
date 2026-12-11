import "server-only";
import { catalogFiles, MESSAGE_FILES, type MessageFile } from "@/messages/catalog";
import type { AppLocale } from "./routing";

export type { MessageFile };
export type Messages = Record<string, unknown>;

/** Files every client page gets (shell, forms, tables, shared statuses). */
export const CLIENT_BASE_FILES = ["common"] as const satisfies readonly MessageFile[];

/** Merges the given feature files (each file's root holds whole namespaces, so no key collides). */
export function pickMessages(locale: AppLocale, files: readonly MessageFile[]): Messages {
  const catalog = catalogFiles[locale] as Record<MessageFile, Messages>;
  return Object.assign({}, ...[...new Set(files)].map((file) => catalog[file]));
}

/** Every file: for server code only (request config, API errors, emails, exports). */
export function allMessages(locale: AppLocale): Messages {
  return pickMessages(locale, MESSAGE_FILES);
}
