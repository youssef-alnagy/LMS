import "reflect-metadata";
import { afterAll, beforeAll } from "vitest";
import { closeDataSource, getDataSource } from "@/lib/database/database";

// Integration tests use DATABASE_URL_TEST (env.ts selects it when VITEST is set).
beforeAll(async () => {
  const dataSource = await getDataSource();
  await dataSource.runMigrations({ transaction: "each" });
});

afterAll(async () => {
  await closeDataSource();
});
