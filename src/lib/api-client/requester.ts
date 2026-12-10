import { ApiError, toApiError } from "./api-error";
import type {
  Endpoint,
  EndpointBody,
  EndpointParams,
  EndpointQuery,
  EndpointResponse,
} from "./endpoint";

export const API_BASE_URL = "/api";
export const CSRF_COOKIE = "lms_csrf";
export const CSRF_HEADER = "X-CSRF-Token";

export interface RequestOptions<E extends Endpoint> {
  params?: EndpointParams<E>;
  query?: EndpointQuery<E>;
  body?: EndpointBody<E>;
  signal?: AbortSignal;
}

/** Serialises a query object, skipping undefined/null/empty values (adapted from the toolkit). */
export function buildQueryString(query?: object): string {
  if (!query) return "";
  const parts: string[] = [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    const values: unknown[] = Array.isArray(value) ? value : [value];
    for (const item of values) {
      if (item === undefined || item === null || item === "") continue;
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(item))}`);
    }
  }
  return parts.length ? `?${parts.join("&")}` : "";
}

/** Replaces `:param` placeholders in an endpoint URL. */
export function buildPath(url: string, params?: object): string {
  if (!params) return url;
  return url.replace(/:([A-Za-z0-9_]+)/g, (_, name: string) => {
    const value = (params as Record<string, unknown>)[name];
    if (value === undefined || value === null) throw new Error(`Missing path param "${name}"`);
    return encodeURIComponent(String(value));
  });
}

function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie.split("; ").find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

/** Called on 401 for authenticated requests; set by the app (redirect to login). */
let unauthorizedHandler: ((error: ApiError) => void) | undefined;
export function setUnauthorizedHandler(handler: (error: ApiError) => void): void {
  unauthorizedHandler = handler;
}

/** Performs a typed request against the LMS API. Throws ApiError on failure. */
export async function requester<E extends Endpoint>(
  endpoint: E,
  options: RequestOptions<E> = {},
): Promise<EndpointResponse<E>> {
  const url =
    API_BASE_URL + buildPath(endpoint.url, options.params ?? undefined) +
    buildQueryString(options.query ?? undefined);

  const headers: Record<string, string> = { Accept: "application/json" };
  const hasBody = options.body !== undefined && endpoint.method !== "GET";
  if (hasBody) headers["Content-Type"] = "application/json";
  if (endpoint.method !== "GET") {
    const csrf = readCookie(CSRF_COOKIE);
    if (csrf) headers[CSRF_HEADER] = csrf;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: endpoint.method,
      headers,
      body: hasBody ? JSON.stringify(options.body) : undefined,
      credentials: "same-origin",
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError({ statusCode: 0, message: "Network error", code: "NETWORK_ERROR" });
  }

  if (response.status === 204) return undefined as EndpointResponse<E>;

  const text = await response.text();
  let body: unknown = undefined;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }

  if (!response.ok) {
    const error = toApiError(response.status, body, response.statusText || "Request failed");
    if (response.status === 401 && unauthorizedHandler) unauthorizedHandler(error);
    throw error;
  }

  return body as EndpointResponse<E>;
}
