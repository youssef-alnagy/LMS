import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

export const LIBRARY_TIMEZONE = process.env.LIBRARY_TIMEZONE ?? "Africa/Cairo";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  return {
    locale,
    timeZone: LIBRARY_TIMEZONE,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
