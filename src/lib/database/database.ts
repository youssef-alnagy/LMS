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
 * DataSources are cached on globalThis, keyed by the entity registry array (ARCHITECTURE §6, D-37).
 *
 * TypeORM matches metadata by class identity. A production Next server can load the entity
 * modules more than once (e.g. one copy for Route Handlers and one for page rendering), and
 * development hot reload re-evaluates them. Each distinct copy of `entities` therefore gets its
 * own DataSource; in development, stale copies beyond a small cap are closed so pools don't leak.
 */
interface CachedDataSource {
  promise: Promise<DataSource>;
  lastUsed: number;
}
const globalForDb = globalThis as unknown as { __lmsDataSources?: Map<unknown, CachedDataSource> };
const registry = (globalForDb.__lmsDataSources ??= new Map<unknown, CachedDataSource>());
const DEV_MAX_DATA_SOURCES = 4;

async function createDataSource(): Promise<DataSource> {
  const dataSource = new DataSource(buildDataSourceOptions(env.databaseUrl));
  return dataSource.initialize();
}

function evictStale(): void {
  if (env.isProduction || registry.size <= DEV_MAX_DATA_SOURCES) return;
  const oldest = [...registry.entries()].sort((a, b) => a[1].lastUsed - b[1].lastUsed)[0];
  if (!oldest) return;
  registry.delete(oldest[0]);
  void oldest[1].promise.then((dataSource) => dataSource.destroy()).catch(() => undefined);
}

export async function getDataSource(): Promise<DataSource> {
  let cached = registry.get(entities);
  if (!cached) {
    const promise = createDataSource().catch((error: unknown) => {
      registry.delete(entities);
      throw error;
    });
    cached = { promise, lastUsed: Date.now() };
    registry.set(entities, cached);
    evictStale();
  }
  cached.lastUsed = Date.now();
  return cached.promise;
}

/** Repository for an entity, bound to the given transaction manager when provided. */
export async function repo<T extends ObjectLiteral>(
  entity: EntityTarget<T>,
  manager?: EntityManager,
): Promise<Repository<T>> {
  if (manager) return manager.getRepository(entity);
  return (await getDataSource()).getRepository(entity);
}

/** Closes every cached DataSource (tests / scripts). */
export async function closeDataSource(): Promise<void> {
  const pending = [...registry.values()].map((cached) => cached.promise);
  registry.clear();
  await Promise.all(pending.map(async (promise) => (await promise.catch(() => null))?.destroy()));
}
