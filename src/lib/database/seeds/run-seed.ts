/**
 * Idempotent seed (ARCHITECTURE §7).
 *   npm run db:seed              → default policies + the first Admin (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD)
 *   npm run db:seed -- --demo    → also the demo data in seeds/data (demo/index.ts): users, categories,
 *                                  authors, books, then loans, fines and reservations (only into a
 *                                  database with no loans yet)
 */
import "reflect-metadata";
import { env } from "@/lib/config/env";
import { closeDataSource, getDataSource } from "@/lib/database/database";
import { seedBase } from "./seed-base";

async function main() {
  const demo = process.argv.includes("--demo");
  const dataSource = await getDataSource();
  await seedBase(dataSource, env.seed);
  if (demo) {
    const { seedDemo } = await import("./demo");
    await seedDemo(dataSource);
  }
  console.log(`Seed complete${demo ? " (with demo data)" : ""}.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => closeDataSource());
