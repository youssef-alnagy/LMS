import { Column, Entity, PrimaryColumn } from "typeorm";

/**
 * D-49: one row per library day whose scheduled maintenance completed. The primary key makes a day
 * impossible to record twice; manual runs never write here.
 */
@Entity("maintenance_daily_runs")
export class MaintenanceDailyRun {
  /** Library calendar date `YYYY-MM-DD` (`LIBRARY_TIMEZONE`). */
  @PrimaryColumn({ type: "date" })
  runDate: string;

  @Column({ type: "timestamptz", default: () => "now()" })
  completedAt: Date;
}
