import type { APIRequestContext, APIResponse, PlaywrightWorkerArgs } from "@playwright/test";
import { E2E_BASE_URL, USERS, type RoleKey } from "../env";

export interface Credentials {
  email: string;
  password: string;
}

export interface ApiResult<T = unknown> {
  status: number;
  body: T;
}

/** Thin client for the LMS REST API: keeps the session cookie and sends the CSRF header. */
export class Api {
  constructor(
    readonly ctx: APIRequestContext,
    private readonly csrf: string,
  ) {}

  private async send<T>(method: string, url: string, data?: unknown): Promise<ApiResult<T>> {
    const res: APIResponse = await this.ctx.fetch(url, {
      method,
      data,
      headers: { "x-csrf-token": this.csrf, origin: E2E_BASE_URL },
    });
    const text = await res.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }
    return { status: res.status(), body: body as T };
  }

  get<T = unknown>(url: string) {
    return this.send<T>("GET", url);
  }
  post<T = unknown>(url: string, data?: unknown) {
    return this.send<T>("POST", url, data);
  }
  patch<T = unknown>(url: string, data?: unknown) {
    return this.send<T>("PATCH", url, data);
  }
  put<T = unknown>(url: string, data?: unknown) {
    return this.send<T>("PUT", url, data);
  }
  delete<T = unknown>(url: string) {
    return this.send<T>("DELETE", url);
  }

  /** Like the verbs above but throws unless the response is 2xx; returns the parsed body. */
  async ok<T>(call: Promise<ApiResult<T>>): Promise<T> {
    const result = await call;
    if (result.status < 200 || result.status >= 300) {
      throw new Error(`API call failed with ${result.status}: ${JSON.stringify(result.body)}`);
    }
    return result.body;
  }

  dispose() {
    return this.ctx.dispose();
  }
}

export async function loginApi(playwright: PlaywrightWorkerArgs["playwright"], creds: Credentials): Promise<Api> {
  const ctx = await playwright.request.newContext({ baseURL: E2E_BASE_URL });
  const res = await ctx.post("/api/auth/login", { data: creds, headers: { origin: E2E_BASE_URL } });
  if (!res.ok()) throw new Error(`Login as ${creds.email} failed: ${res.status()} ${await res.text()}`);
  const state = await ctx.storageState();
  const csrf = state.cookies.find((c) => c.name === "lms_csrf")?.value ?? "";
  return new Api(ctx, csrf);
}

export const roleCredentials = (role: RoleKey): Credentials => ({
  email: USERS[role].email,
  password: USERS[role].password,
});
