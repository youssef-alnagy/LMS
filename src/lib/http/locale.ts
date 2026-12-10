import "server-only";
import { routing, type AppLocale } from "@/i18n/routing";

/** Request locale for API messages: NEXT_LOCALE cookie (set by next-intl), then Accept-Language. */
export function localeFromRequest(request: Request): AppLocale {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = /(?:^|;\s*)NEXT_LOCALE=([a-z]{2})/.exec(cookieHeader);
  const fromCookie = match?.[1];
  if (fromCookie && (routing.locales as readonly string[]).includes(fromCookie)) return fromCookie as AppLocale;
  const accept = request.headers.get("accept-language")?.toLowerCase() ?? "";
  if (accept.startsWith("en")) return "en";
  if (accept.startsWith("ar")) return "ar";
  return routing.defaultLocale;
}
