import type { DataSource } from "typeorm";

/** Demo data for the university demonstration. Filled in as features land (Phase 11). */
export async function seedDemo(dataSource: DataSource): Promise<void> {
  void dataSource;
  console.log("Demo data: nothing to add yet.");
}
