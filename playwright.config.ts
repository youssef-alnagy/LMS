import { defineConfig, devices } from "@playwright/test";
import type { TestOptions } from "./e2e/fixtures";
import { E2E_BASE_URL, E2E_ENV } from "./e2e/env";

const prod = process.env.E2E_PROD === "1";
/** NFR-15: `npm run test:e2e:browsers` also runs the page walk and key flows in Firefox, WebKit (Safari) and Chrome. */
const allBrowsers = process.env.E2E_BROWSERS === "1";
const crossBrowser = (name: string, device: (typeof devices)[string], channel?: string) =>
  (["en", "ar"] as const).map((lng) => ({
    name: `${name}-${lng}`,
    testMatch: /tests\/(walk|flows)\.spec\.ts/,
    dependencies: ["setup"],
    use: { ...device, ...(channel ? { channel } : {}), lng, storageState: undefined },
  }));

/**
 * LMS end-to-end suite. Runs against its own database (lms_e2e) that reset-db.ts resets on
 * every run, and its own Next server on port 3200. See e2e/README.md.
 */
export default defineConfig<TestOptions>({
  testDir: "./e2e",
  testMatch: ["tests/**/*.spec.ts", "setup/**/*.setup.ts"],
  fullyParallel: false,
  workers: 2,
  retries: 0,
  timeout: prod ? 45_000 : 90_000,
  expect: { timeout: prod ? 10_000 : 20_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  outputDir: "test-results",
  use: {
    baseURL: E2E_BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 15_000,
    navigationTimeout: prod ? 30_000 : 60_000,
    ...devices["Desktop Chrome"],
  },
  projects: [
    { name: "setup", testMatch: /setup\/.*\.setup\.ts/ },
    {
      name: "en",
      testMatch: /tests\/.*\.spec\.ts/,
      dependencies: ["setup"],
      use: { lng: "en", storageState: undefined },
    },
    {
      name: "ar",
      // The Arabic pass: every page per role plus the key flows (issue, return, reserve).
      testMatch: /tests\/(walk|flows)\.spec\.ts/,
      dependencies: ["setup"],
      use: { lng: "ar", storageState: undefined },
    },
    ...(allBrowsers
      ? [
          ...crossBrowser("firefox", devices["Desktop Firefox"]),
          ...crossBrowser("webkit", devices["Desktop Safari"]),
          ...crossBrowser("chrome", devices["Desktop Chrome"], "chrome"),
        ]
      : []),
  ],
  webServer: {
    // Reset the e2e database first (drop schema, migrate, seed), then start the app on it.
    command: prod
      ? "npx tsx e2e/reset-db.ts && npm run build && npm run start -- -p 3200"
      : "npx tsx e2e/reset-db.ts && npm run dev -- -p 3200",
    url: `${E2E_BASE_URL}/en/login`,
    reuseExistingServer: process.env.E2E_REUSE === "1",
    timeout: prod ? 600_000 : 180_000,
    env: { ...E2E_ENV, ...(prod ? { NODE_ENV: "production" } : {}) },
    stdout: "ignore",
    stderr: "pipe",
  },
});
