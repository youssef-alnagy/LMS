import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { allMessages } from "./messages";
import { routing } from "./routing";

export const LIBRARY_TIMEZONE = process.env.LIBRARY_TIMEZONE ?? "Africa/Cairo";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  return {
    locale,
    timeZone: LIBRARY_TIMEZONE,
    // Server Components and API code see every file; Client Components get theirs via <IntlScope>.
    messages: allMessages(locale),
  };
});
