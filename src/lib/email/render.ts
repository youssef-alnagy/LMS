import "server-only";
import { directionOf, type AppLocale } from "@/i18n/routing";
import { serverTranslator, type ServerTranslator } from "@/lib/http/translator";

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

export interface EmailTemplate {
  subject: string;
  /** Paragraphs of plain text. */
  paragraphs: string[];
  /** Optional call-to-action button/link. */
  action?: { label: string; url: string };
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Wraps a template in the standard bilingual layout: greeting, body, optional action link and
 * signature, with `lang`/`dir` set for the recipient's language (D-17). Text comes from the
 * `emails.*` message keys through `serverTranslator`.
 */
export function renderEmail(
  locale: AppLocale,
  recipientName: string,
  build: (t: ServerTranslator) => EmailTemplate,
): EmailContent {
  const t = serverTranslator(locale);
  const template = build(t);
  const greeting = t("emails.greeting", { name: recipientName });
  const signature = t("emails.signature", { library: t("app.name") });
  const dir = directionOf(locale);

  const paragraphsHtml = template.paragraphs.map((p) => `<p style="margin:0 0 16px">${escapeHtml(p)}</p>`).join("");
  const actionHtml = template.action
    ? `<p style="margin:0 0 16px"><a href="${escapeHtml(template.action.url)}" style="display:inline-block;padding:10px 20px;background:#1d4ed8;color:#ffffff;text-decoration:none;border-radius:6px">${escapeHtml(template.action.label)}</a></p>` +
      `<p style="margin:0 0 16px;font-size:12px;color:#555555;word-break:break-all"><a href="${escapeHtml(template.action.url)}">${escapeHtml(template.action.url)}</a></p>`
    : "";

  const html =
    `<!doctype html><html lang="${locale}" dir="${dir}"><head><meta charset="utf-8"><title>${escapeHtml(template.subject)}</title></head>` +
    `<body dir="${dir}" style="font-family:Arial,Tahoma,sans-serif;font-size:15px;line-height:1.6;color:#111111;direction:${dir};text-align:${dir === "rtl" ? "right" : "left"}">` +
    `<p style="margin:0 0 16px">${escapeHtml(greeting)}</p>${paragraphsHtml}${actionHtml}` +
    `<p style="margin:24px 0 0;color:#555555">${escapeHtml(signature)}</p></body></html>`;

  const text = [greeting, ...template.paragraphs, ...(template.action ? [`${template.action.label}: ${template.action.url}`] : []), signature].join(
    "\n\n",
  );

  return { subject: template.subject, html, text };
}
