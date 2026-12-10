import { Check, Column, Entity, Index, JoinColumn, ManyToOne, OneToOne, PrimaryGeneratedColumn } from "typeorm";
import { FineStatus, enumValues } from "@/enums";
import { Loan } from "@/features/loans/server/loan.entity";
import { User } from "@/features/users/server/user.entity";
import { CreatedAtColumn, MoneyColumn, UpdatedAtColumn } from "@/lib/database/columns";

/** SRS Fine (DATABASE_DESIGN §4.8). At most one per loan; never created with amount 0. */
@Entity("fines")
@Check("chk_fines_amount_positive", `"amount" > 0`)
@Index("idx_fines_member_status", ["memberId", "status"])
@Index("idx_fines_paid_at", ["paidAt"])
export class Fine {
  @PrimaryGeneratedColumn("identity", { generatedIdentity: "ALWAYS" })
  id: number;

  @OneToOne(() => Loan, { onDelete: "RESTRICT", nullable: false })
  @JoinColumn({ name: "loan_id" })
  loan: Loan;

  @Index("uq_fines_loan", { unique: true })
  @Column({ type: "int" })
  loanId: number;

  @ManyToOne(() => User, { onDelete: "RESTRICT", nullable: false })
  @JoinColumn({ name: "member_id" })
  member: User;

  @Column({ type: "int" })
  memberId: number;

  /** numeric(10,2) as a string, e.g. "12.00". */
  @MoneyColumn()
  amount: string;

  @Column({ type: "varchar", length: 255 })
  reason: string;

  @Column({ type: "enum", enum: enumValues(FineStatus), enumName: "fine_status", default: FineStatus.UNPAID })
  status: FineStatus;

  @Column({ type: "timestamptz", nullable: true })
  paidAt: Date | null;

  @ManyToOne(() => User, { onDelete: "RESTRICT", nullable: true })
  @JoinColumn({ name: "collected_by_id" })
  collectedBy: User | null;

  @Column({ type: "int", nullable: true })
  collectedById: number | null;

  @Column({ type: "timestamptz", nullable: true })
  waivedAt: Date | null;

  @ManyToOne(() => User, { onDelete: "RESTRICT", nullable: true })
  @JoinColumn({ name: "waived_by_id" })
  waivedBy: User | null;

  @Column({ type: "int", nullable: true })
  waivedById: number | null;

  @Column({ type: "varchar", length: 500, nullable: true })
  waiverReason: string | null;

  @CreatedAtColumn()
  createdAt: Date;

  @UpdatedAtColumn()
  updatedAt: Date;
}
