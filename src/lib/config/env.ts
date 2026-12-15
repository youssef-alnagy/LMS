import "server-only";

/**
 * Typed server configuration read from environment variables.
 *
 * Local development works with zero configuration: every value falls back to the
 * local defaults (Postgres on 5433). In production
 * (`NODE_ENV=production`) the secrets marked "required in production" must be set,
 * otherwise the server refuses to start. See README "Configuration".
 */

const isProduction = process.env.NODE_ENV === "production";
/** `next build` evaluates server modules; secrets are only enforced when the server actually runs. */
const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
const enforceRequired = isProduction && !isBuildPhase;
const isTest = process.env.NODE_ENV === "test" || process.env.VITEST === "true";

function read(name: string, devDefault: string, requiredInProduction = false): string {
  const value = process.env[name];
  if (value !== undefined && value !== "") return value;
  if (enforceRequired && requiredInProduction) {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return devDefault;
}

const DEV_JWT_SECRET = "lms-local-development-secret-do-not-use-in-production";

export const env = {
  isProduction,
  isTest,
  appUrl: read("APP_URL", "http://localhost:3000"),
  jwtSecret: read("JWT_SECRET", DEV_JWT_SECRET, true),
  libraryTimezone: read("LIBRARY_TIMEZONE", "Africa/Cairo"),
  databaseUrl: isTest
    ? read("DATABASE_URL_TEST", "postgres://lms:lms@localhost:5433/lms_test")
    : read("DATABASE_URL", "postgres://lms:lms@localhost:5433/lms", true),
  jobs: {
    enabled: read("JOBS_ENABLED", "true") === "true",
    cronSecret: read("CRON_SECRET", ""),
  },
  seed: {
    adminEmail: read("SEED_ADMIN_EMAIL", "admin@library.local"),
    adminPassword: read("SEED_ADMIN_PASSWORD", "Admin12345"),
  },
} as const;

if (enforceRequired && env.jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters in production");
}
