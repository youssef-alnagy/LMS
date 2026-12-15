import "server-only";
import type { EntityManager } from "typeorm";
import { getDataSource } from "./database";

/** Runs `work` inside one database transaction (NFR-11). */
export interface TransactionContext {
  manager: EntityManager;
}

export async function withTransaction<T>(work: (tx: TransactionContext) => Promise<T>): Promise<T> {
  const dataSource = await getDataSource();
  return dataSource.transaction((manager) => work({ manager }));
}
