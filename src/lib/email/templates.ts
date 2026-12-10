import "server-only";
import type { AppLocale } from "@/i18n/routing";
import { renderEmail, type EmailContent } from "./render";

/** Password reset email (FR-04), in the recipient's preferred language. */
export function passwordResetEmail(locale: AppLocale, recipientName: string, resetUrl: string): EmailContent {
  return renderEmail(locale, recipientName, (t) => ({
    subject: t("emails.passwordResetSubject"),
    paragraphs: [t("emails.passwordResetBody")],
    action: { label: t("emails.passwordResetAction"), url: resetUrl },
  }));
}

/** In-app notification mirrored by email (FR-37): the stored message plus a link into the app. */
export function notificationEmail(
  locale: AppLocale,
  recipientName: string,
  subject: string,
  message: string,
  link: { label: string; url: string } | null,
): EmailContent {
  return renderEmail(locale, recipientName, () => ({
    subject,
    paragraphs: [message],
    ...(link ? { action: link } : {}),
  }));
}
