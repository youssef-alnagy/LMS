import { test as base, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import path from "node:path";
import { Api, loginApi, roleCredentials, type Credentials } from "./helpers/api";
import { translator, type Locale, type Translate } from "./helpers/i18n";
import { USERS, type RoleKey } from "./env";

export const AUTH_DIR = path.resolve(__dirname, ".auth");
export const authFile = (role: RoleKey): string => path.join(AUTH_DIR, `${role}.json`);

export interface TestOptions {
  /** Interface language of the run: set per project (`en`, `ar`). */
  lng: Locale;
}

interface Fixtures {
  t: Translate;
  /** Path under the locale prefix: `go("/staff")` → `/en/staff` or `/ar/staff`. */
  url: (route: string) => string;
  /** API client logged in as a seeded role (fresh login, cached per test). */
  apiAs: (role: RoleKey) => Promise<Api>;
  /** API client logged in as any user (e.g. a member created by the test). */
  apiFor: (creds: Credentials) => Promise<Api>;
  /** A new browser page signed in as a seeded role (storage state from the setup project). */
  pageAs: (role: RoleKey) => Promise<Page>;
  /** A new browser page signed in as any user, through the login API. */
  pageFor: (creds: Credentials) => Promise<Page>;
}

async function pageWithState(browser: Browser, state: string | undefined, baseURL: string | undefined, opened: BrowserContext[]) {
  const context = await browser.newContext({ storageState: state, baseURL });
  opened.push(context);
  return context.newPage();
}

export const test = base.extend<TestOptions & Fixtures>({
  lng: ["en", { option: true }],
  t: async ({ lng }, provide) => provide(translator(lng)),
  url: async ({ lng }, provide) => provide((route) => `/${lng}${route === "/" ? "" : route}`),
  apiAs: async ({ playwright }, provide) => {
    const apis: Api[] = [];
    await provide(async (role) => {
      const api = await loginApi(playwright, roleCredentials(role));
      apis.push(api);
      return api;
    });
    await Promise.all(apis.map((a) => a.dispose()));
  },
  apiFor: async ({ playwright }, provide) => {
    const apis: Api[] = [];
    await provide(async (creds) => {
      const api = await loginApi(playwright, creds);
      apis.push(api);
      return api;
    });
    await Promise.all(apis.map((a) => a.dispose()));
  },
  pageAs: async ({ browser, baseURL }, provide) => {
    const opened: BrowserContext[] = [];
    await provide((role) => pageWithState(browser, authFile(role), baseURL, opened));
    await Promise.all(opened.map((c) => c.close()));
  },
  pageFor: async ({ browser, baseURL, playwright }, provide) => {
    const opened: BrowserContext[] = [];
    await provide(async (creds) => {
      const api = await loginApi(playwright, creds);
      const state = await api.ctx.storageState();
      await api.dispose();
      const context = await browser.newContext({ storageState: state, baseURL });
      opened.push(context);
      return context.newPage();
    });
    await Promise.all(opened.map((c) => c.close()));
  },
});

export { expect, USERS };
