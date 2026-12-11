import { execFileSync } from "node:child_process";
import { Client } from "pg";
import { E2E_DATABASE_URL, E2E_ENV } from "./env";

/** Safety: this suite drops the whole public schema, so it may only ever touch a *_e2e database. */
function assertE2eDatabase(url: string): void {
  const name = new URL(url).pathname.replace(/^\//, "");
  if (!name.endsWith("_e2e")) {
    throw new Error(`Refusing to reset "${name}": the E2E database name must end with _e2e.`);
  }
}

/**
 * Resets lms_e2e (drop schema, migrate, seed demo data) so every run starts from the same state.
 */
/** Creates the E2E database on first use (same server, connecting through the `postgres` database). */
async function ensureDatabase(url: string): Promise<void> {
  const target = new URL(url);
  const name = target.pathname.replace(/^\//, "");
  const admin = new URL(url);
  admin.pathname = "/postgres";
  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
    if (!rowCount) await client.query(`CREATE DATABASE "${name}"`);
  } finally {
    await client.end();
  }
}

async function resetDatabase(): Promise<void> {
  assertE2eDatabase(E2E_DATABASE_URL);
  await ensureDatabase(E2E_DATABASE_URL);
  const client = new Client({ connectionString: E2E_DATABASE_URL });
  await client.connect();
  try {
    await client.query("DROP SCHEMA IF EXISTS public CASCADE");
    await client.query("CREATE SCHEMA public");
  } finally {
    await client.end();
  }
  const env = { ...process.env, ...E2E_ENV };
  const run = (script: string, args: string[] = []) =>
    execFileSync("npm", ["run", "--silent", script, ...args], { env, stdio: "inherit" });
  run("db:migrate");
  run("db:seed", ["--", "--demo"]);
}

resetDatabase().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
