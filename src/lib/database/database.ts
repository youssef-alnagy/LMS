import "server-only";
import "reflect-metadata";
import {
  DataSource,
  type EntityManager,
  type EntityTarget,
  type ObjectLiteral,
  type Repository,
} from "typeorm";
import { env } from "@/lib/config/env";
import { buildDataSourceOptions } from "./data-source-options";
import { entities } from "./entities";

/**
 * One shared DataSource per process (ARCHITECTURE §6). The initialising promise is cached
 * on globalThis so Next.js hot reload / repeated module evaluation never opens a second pool.
 */
const globalForDb = globalThis as unknown as { __lmsDataSource?: Promise<DataSource> };

async function createDataSource(): Promise<DataSource> {
  const dataSource = new DataSource(buildDataSourceOptions(env.databaseUrl));
  return dataSource.initialize();
}

export async function getDataSource(): Promise<DataSource> {
  let pending = globalForDb.__lmsDataSource;
  if (!pending) {
    pending = createDataSource().catch((error: unknown) => {
      globalForDb.__lmsDataSource = undefined;
      throw error;
    });
    globalForDb.__lmsDataSource = pending;
  }
  const dataSource = await pending;

  // Development hot reload re-evaluates entity modules, producing new class identities that the
  // cached DataSource has no metadata for. Rebuild the DataSource once in that case.
  if (!env.isProduction && !entities.every((entity) => dataSource.hasMetadata(entity))) {
    await dataSource.destroy().catch(() => undefined);
    globalForDb.__lmsDataSource = createDataSource();
    return globalForDb.__lmsDataSource;
  }
  return dataSource;
}

/** Repository for an entity, bound to the given transaction manager when provided. */
export async function repo<T extends ObjectLiteral>(
  entity: EntityTarget<T>,
  manager?: EntityManager,
): Promise<Repository<T>> {
  if (manager) return manager.getRepository(entity);
  return (await getDataSource()).getRepository(entity);
}

/** Closes the shared DataSource (tests / scripts). */
export async function closeDataSource(): Promise<void> {
  const pending = globalForDb.__lmsDataSource;
  globalForDb.__lmsDataSource = undefined;
  if (pending) await (await pending).destroy();
}
