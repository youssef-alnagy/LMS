/**
 * Demo data for `npm run db:seed -- --demo`, from the JSON files in seeds/data. Idempotent: rows are
 * matched by email, name or ISBN, and circulation is written only into a database with no loans.
 * The data is checked once before anything is written, then seeded parents first.
 */
import type { DataSource } from "typeorm";
import { seedAuthors } from "./authors";
import { seedBooks } from "./books";
import { seedCategories } from "./categories";
import { seedCirculation } from "./circulation";
import { seedUsers } from "./users";
import { validateDemoData } from "./validate";

export async function seedDemo(dataSource: DataSource): Promise<void> {
  validateDemoData();
  await seedUsers(dataSource);
  const categoryIds = await seedCategories(dataSource);
  const authorIds = await seedAuthors(dataSource);
  await seedBooks(dataSource, categoryIds, authorIds);
  await seedCirculation(dataSource); // loans → fines → reservations → copies → notifications → audit
}
