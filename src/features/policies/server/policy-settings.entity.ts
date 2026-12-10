import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from "typeorm";
import { MoneyColumn, UpdatedAtColumn } from "@/lib/database/columns";
import { User } from "@/features/users/server/user.entity";

/** Library policies (FR-41, Appendix A). Exactly one row, id = 1 (DATABASE_DESIGN §4.10). */
@Entity("policy_settings")
@Check("chk_policy_settings_singleton", "id = 1")
@Check("chk_policy_settings_fine_cap", "fine_cap >= daily_fine_rate")
export class PolicySettings {
  @PrimaryColumn({ type: "smallint", default: 1 })
  id: number;

  @Column({ type: "smallint", default: 14 })
  loanPeriodDays: number;

  @Column({ type: "smallint", default: 5 })
  maxActiveLoans: number;

  @Column({ type: "smallint", default: 2 })
  maxRenewals: number;

  @MoneyColumn({ default: "2.00" })
  dailyFineRate: string;

  @MoneyColumn({ default: "100.00" })
  fineCap: string;

  @Column({ type: "smallint", default: 3 })
  reservationHoldDays: number;

  @UpdatedAtColumn()
  updatedAt: Date;

  @ManyToOne(() => User, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "updated_by_id" })
  updatedBy: Relation<User> | null;

  @Column({ type: "int", nullable: true })
  updatedById: number | null;
}
