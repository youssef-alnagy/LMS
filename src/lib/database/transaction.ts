import "server-only";
import type { EntityManager } from "typeorm";
import { getDataSource } from "./database";

/**
 * Runs `work` inside one database transaction (NFR-11). Side effects that must only happen
 * after commit (e.g. sending email) are queued with `afterCommit` and run once it succeeds.
 */
export interface TransactionContext {
  manager: EntityManager;
  afterCommit: (task: () => Promise<void> | void) => void;
}

export async function withTransaction<T>(work: (tx: TransactionContext) => Promise<T>): Promise<T> {
  const dataSource = await getDataSource();
  const tasks: Array<() => Promise<void> | void> = [];
  const result = await dataSource.transaction((manager) =>
    work({ manager, afterCommit: (task) => tasks.push(task) }),
  );
  for (const task of tasks) {
    try {
      await task();
    } catch (error) {
      // After-commit tasks are best-effort (e.g. email); they never undo the business operation.
      console.error("[afterCommit] task failed", error);
    }
  }
  return result;
}
