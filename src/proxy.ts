import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { PROTECTED_PREFIXES } from "./features/auth/auth.paths";
import { routing } from "./i18n/routing";
import { SESSION_COOKIE } from "./lib/auth/session-cookie";
import { verifySession } from "./lib/auth/jwt";

const handleI18nRouting = createMiddleware(routing);

/** `/ar/my/loans` → `{ locale: "ar", rest: "/my/loans" }`; null when the path has no known locale prefix. */
function splitLocale(pathname: string): { locale: string; rest: string } | null {
  const match = /^\/([^/]+)(\/.*)?$/.exec(pathname);
  const locale = match?.[1];
  if (!match || !locale || !(routing.locales as readonly string[]).includes(locale)) return null;
  return { locale, rest: match[2] ?? "/" };
}

function isProtected(rest: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => rest === prefix || rest.startsWith(`${prefix}/`));
}

/**
 * Coarse page protection (ARCHITECTURE §5): protected areas without a valid session JWT
 * (signature + expiry only, no database) redirect to the login page. Layouts re-check on the server
 * and the API is the real enforcement point. Everything else goes through next-intl routing.
 */
export default async function proxy(request: NextRequest) {
  const parts = splitLocale(request.nextUrl.pathname);
  if (parts && isProtected(parts.rest)) {
    const claims = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
    if (!claims) {
      const login = new URL(`/${parts.locale}/login`, request.url);
      login.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
      return NextResponse.redirect(login);
    }
  }
  return handleI18nRouting(request);
}

export const config = {
  // Everything except API routes, Next internals and static files.
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
