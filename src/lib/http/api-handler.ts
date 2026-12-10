import "server-only";
import type { NextRequest } from "next/server";
import type { z } from "zod";
import type { UserRole } from "@/enums";
import type { AppLocale } from "@/i18n/routing";
import { resolveSession, type CurrentUser } from "@/lib/auth/current-user";
import { SESSION_REFRESH_AFTER_SECONDS } from "@/lib/auth/jwt";
import { refreshSession } from "@/lib/auth/session";
import { env } from "@/lib/config/env";
import { translateMessage } from "@/lib/validation/messages";
import type { ApiErrorBody } from "@/types/api";
import { assertCsrf } from "./csrf";
import { AppError, ForbiddenError, UnauthorizedError, isAppError } from "./errors";
import { localeFromRequest } from "./locale";
import { serverTranslator, translateOr, type ServerTranslator } from "./translator";
import { parseWith, searchParamsToObject } from "./validation";

type AnySchema = z.ZodType;

interface HandlerOptions<B extends AnySchema | undefined, Q extends AnySchema | undefined, P extends AnySchema | undefined> {
  /** `public`: no session needed (user is still resolved if present). Default `required`. */
  auth?: "public" | "required";
  /** Allowed roles; implies `auth: "required"`. */
  roles?: readonly UserRole[];
  body?: B;
  query?: Q;
  params?: P;
  /** Background polling: must not extend the inactivity window (FR-03). */
  passive?: boolean;
}

type Infer<S> = S extends AnySchema ? z.output<S> : undefined;

export interface HandlerContext<B, Q, P, U> {
  request: NextRequest;
  body: B;
  query: Q;
  params: P;
  user: U;
  locale: AppLocale;
  t: ServerTranslator;
}

type RouteContext = { params: Promise<Record<string, string | string[]>> };

/** Marker for explicit responses with a status code. */
export class ApiResponse {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {}
}
export const created = (body: unknown) => new ApiResponse(201, body);
export const accepted = (body: unknown = null) => new ApiResponse(202, body);
export const noContent = () => new ApiResponse(204, null);

function errorResponse(error: AppError, t: ServerTranslator, locale: AppLocale): Response {
  const body: ApiErrorBody = {
    statusCode: error.statusCode,
    error: error.code,
    message: translateOr(t, `errors.${error.code}`, translateOr(t, "errors.GENERIC", error.code), messageValues(error.details, locale)),
    ...(error.validationErrors
      ? {
          validationErrors: error.validationErrors.map((v) => ({
            field: v.field,
            message: translateMessage(t, v.message) ?? v.message,
          })),
        }
      : {}),
    ...(error.details ? { details: error.details } : {}),
  };
  return Response.json(body, { status: error.statusCode });
}

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const FORMAT_LOCALES: Record<AppLocale, string> = { ar: "ar-EG", en: "en-GB" };

/**
 * Interpolation values for the translated message. ISO date-times (e.g. `lockedUntil`) are shown
 * to humans in the request locale and the library timezone; the raw ISO stays in `details`.
 */
export function messageValues(
  details: Record<string, unknown> | undefined,
  locale: AppLocale,
): Record<string, string | number> | undefined {
  if (!details) return undefined;
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(details)) {
    if (typeof v === "string" && ISO_DATE_TIME.test(v) && !Number.isNaN(Date.parse(v))) {
      out[k] = new Intl.DateTimeFormat(FORMAT_LOCALES[locale], {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: env.libraryTimezone,
      }).format(new Date(v));
    } else if (typeof v === "string" || typeof v === "number") {
      out[k] = v;
    }
  }
  return out;
}

/**
 * The one wrapper every Route Handler uses (ARCHITECTURE §4): authentication, role check,
 * CSRF, Zod parsing of params/query/body, sliding session, and consistent error responses.
 */
export function apiHandler<
  B extends AnySchema | undefined = undefined,
  Q extends AnySchema | undefined = undefined,
  P extends AnySchema | undefined = undefined,
  A extends "public" | "required" = "required",
>(
  options: HandlerOptions<B, Q, P> & { auth?: A },
  handler: (
    ctx: HandlerContext<Infer<B>, Infer<Q>, Infer<P>, A extends "public" ? CurrentUser | null : CurrentUser>,
  ) => Promise<unknown>,
) {
  return async (request: NextRequest, context: RouteContext): Promise<Response> => {
    const locale = localeFromRequest(request);
    const t = serverTranslator(locale);
    try {
      const session = await resolveSession();
      const requireAuth = options.auth !== "public" || Boolean(options.roles);
      if (requireAuth && !session) throw new UnauthorizedError();
      if (options.roles && session && !options.roles.includes(session.user.role)) throw new ForbiddenError();

      assertCsrf(request, Boolean(session));

      const rawParams = context?.params ? await context.params : {};
      const params = (options.params ? parseWith(options.params, rawParams) : undefined) as Infer<P>;
      const query = (
        options.query ? parseWith(options.query, searchParamsToObject(request.nextUrl.searchParams)) : undefined
      ) as Infer<Q>;
      let body = undefined as Infer<B>;
      if (options.body) {
        let json: unknown;
        try {
          json = await request.json();
        } catch {
          json = {};
        }
        body = parseWith(options.body, json) as Infer<B>;
      }

      const result = await handler({
        request,
        body,
        query,
        params,
        user: (session?.user ?? null) as A extends "public" ? CurrentUser | null : CurrentUser,
        locale,
        t,
      });

      // Sliding session (FR-03): re-issue when older than the refresh threshold, unless passive.
      if (session && !options.passive) {
        const age = Math.floor(Date.now() / 1000) - session.claims.issuedAt;
        if (age >= SESSION_REFRESH_AFTER_SECONDS) await refreshSession(session.user.id, session.user.role);
      }

      if (result instanceof Response) return result;
      if (result instanceof ApiResponse) {
        return result.status === 204 ? new Response(null, { status: 204 }) : Response.json(result.body, { status: result.status });
      }
      return Response.json(result ?? null, { status: 200 });
    } catch (error) {
      if (isAppError(error)) return errorResponse(error, t, locale);
      console.error("[api] unhandled error", request.method, request.nextUrl.pathname, error);
      return errorResponse(new AppError(500, "INTERNAL_ERROR"), t, locale);
    }
  };
}
