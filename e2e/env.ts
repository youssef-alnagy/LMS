/** Shared by playwright.config.ts, global-setup and the helpers. Plain constants, no side effects. */
export const E2E_PORT = 3200;
export const E2E_BASE_URL = `http://localhost:${E2E_PORT}`;
export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? "postgres://lms:lms@localhost:5433/lms_e2e";
export const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://localhost:8025";

/** Environment handed to the Next server and to the migrate/seed scripts. */
export const E2E_ENV: Record<string, string> = {
  DATABASE_URL: E2E_DATABASE_URL,
  APP_URL: E2E_BASE_URL,
  JOBS_ENABLED: "false",
  // Mailpit from docker-compose (the production build has no SMTP default).
  SMTP_HOST: "localhost",
  SMTP_PORT: "1025",
  JWT_SECRET: "e2e-only-jwt-secret-with-more-than-32-characters",
  SEED_ADMIN_EMAIL: "admin@library.local",
  SEED_ADMIN_PASSWORD: "Admin12345",
  PORT: String(E2E_PORT),
};

export const USERS = {
  admin: { email: "admin@library.local", password: "Admin12345", name: "System Administrator" },
  librarian: { email: "librarian@library.local", password: "Librarian123", name: "Layla Hassan" },
  member1: { email: "member1@library.local", password: "Member123", name: "Omar Khalil" },
  member2: { email: "member2@library.local", password: "Member123", name: "Sara Mansour" },
  pending: { email: "pending@library.local", password: "Member123", name: "Youssef Adel" },
} as const;
export type RoleKey = keyof typeof USERS;
