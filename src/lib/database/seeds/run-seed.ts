/**
 * Idempotent seed (ARCHITECTURE §7).
 *   npm run db:seed              -> default policies + admin + comprehensive demo data (all modules)
 *   npm run db:seed -- --demo    -> same as above (flag kept for backward compatibility)
 */
import "reflect-metadata";
import { env } from "@/lib/config/env";
import { closeDataSource, getDataSource } from "@/lib/database/database";
import { seedBase } from "./seed-base";

async function main() {
  const demo = process.argv.includes("--demo");
  const dataSource = await getDataSource();
  await seedBase(dataSource, env.seed);

  // Always seed comprehensive realistic data (idempotent). The --demo flag is kept for compatibility.
  const { seedComprehensive } = await import("./seed-comprehensive");
  await seedComprehensive(dataSource);

  console.log(`Seed complete${demo ? " (with demo data)" : ""}.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => closeDataSource());
