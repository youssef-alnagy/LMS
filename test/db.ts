import { closeDataSource, getDataSource } from "@/lib/database/database";

/** Truncates every application table (keeps migrations), restarting identities. */
export async function resetDatabase(): Promise<void> {
  const dataSource = await getDataSource();
  const tables = dataSource.entityMetadatas.map((m) => `"${m.tableName}"`).join(", ");
  if (tables) await dataSource.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}

export { closeDataSource, getDataSource };
