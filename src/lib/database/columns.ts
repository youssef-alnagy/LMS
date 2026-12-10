import { Column, CreateDateColumn, UpdateDateColumn, type ColumnOptions } from "typeorm";

/** `numeric(10,2)` money column; TypeORM returns it as a string (DATABASE_DESIGN §1). */
export function MoneyColumn(options: ColumnOptions = {}) {
  return Column({ type: "numeric", precision: 10, scale: 2, ...options });
}

export function CreatedAtColumn() {
  return CreateDateColumn({ type: "timestamptz" });
}

export function UpdatedAtColumn() {
  return UpdateDateColumn({ type: "timestamptz" });
}
