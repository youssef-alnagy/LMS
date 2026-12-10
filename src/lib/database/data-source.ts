/**
 * DataSource used by the TypeORM CLI (migrations). Not imported by the app.
 *   npm run db:migrate | db:revert | db:migration:generate -- <Name>
 */
import "reflect-metadata";
import { DataSource } from "typeorm";
import { buildDataSourceOptions } from "./data-source-options";

const url =
  process.env.NODE_ENV === "test"
    ? (process.env.DATABASE_URL_TEST ?? "postgres://lms:lms@localhost:5433/lms_test")
    : (process.env.DATABASE_URL ?? "postgres://lms:lms@localhost:5433/lms");

const dataSource = new DataSource(buildDataSourceOptions(url));
export default dataSource;
