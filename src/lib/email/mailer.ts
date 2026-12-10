import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "@/lib/config/env";

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const globalForMailer = globalThis as unknown as { __lmsMailer?: Transporter };

function transport(): Transporter {
  globalForMailer.__lmsMailer ??= nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    ...(env.smtp.user ? { auth: { user: env.smtp.user, pass: env.smtp.password } } : {}),
  });
  return globalForMailer.__lmsMailer;
}

/**
 * Sends one email (ARCHITECTURE §11). Never throws: returns `true` when the SMTP server accepted
 * the message and `false` when it was skipped (no SMTP host) or failed. Callers treat email as
 * best-effort; a failure must never undo a business operation. Message bodies are never logged.
 */
export async function sendEmail(message: OutgoingEmail): Promise<boolean> {
  if (!env.smtp.host) {
    console.warn("[email] SMTP_HOST is not set; email skipped");
    return false;
  }
  try {
    await transport().sendMail({ from: env.smtp.from, ...message });
    return true;
  } catch (error) {
    console.error("[email] send failed", error instanceof Error ? error.message : error);
    return false;
  }
}
