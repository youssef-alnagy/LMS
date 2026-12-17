/**
 * Idempotent seed (ARCHITECTURE §7).
 *   npm run db:seed              → default policies + the first Admin (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD)
 *   npm run db:seed -- --demo    → also demo staff, members, catalogue (seed-demo) and
 *                                  circulation data (seed-circulation, only into a database with no loans)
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
    const { seedDemo } = await import("./seed-demo");
    await seedDemo(dataSource);
    const { seedCirculation } = await import("./seed-circulation");
    await seedCirculation(dataSource);
  }
  console.log(`Seed complete${demo ? " (with demo data)" : ""}.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => closeDataSource());
