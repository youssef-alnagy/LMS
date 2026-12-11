import type { DataSourceOptions } from "typeorm";
import { entities } from "./entities";
import { migrations } from "./migrations";
import { SnakeNamingStrategy } from "./naming-strategy";

/**
 * The single DataSource configuration (ARCHITECTURE §6). Used by the app (`database.ts`),
 * the TypeORM CLI (`data-source.ts`) and integration tests.
 * `synchronize` is always false: the schema changes only through migrations.
 */
export function buildDataSourceOptions(url: string): DataSourceOptions {
  return {
    type: "postgres",
    url,
    entities,
    migrations,
    namingStrategy: new SnakeNamingStrategy(),
    synchronize: false,
    migrationsRun: false,
    logging: process.env.DB_LOGGING === "true" ? ["query", "error"] : ["error"],
    // JIT compilation only adds latency to the short OLTP queries of this app (measured on the
    // 50k-book catalogue search), so it is switched off per connection.
    extra: { max: 10, options: "-c jit=off" },
  };
}
