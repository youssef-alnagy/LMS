import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { AuditAction, enumValues } from "@/enums";
import { User } from "@/features/users/server/user.entity";
import { CreatedAtColumn } from "@/lib/database/columns";

/** FR-42 audit trail (DATABASE_DESIGN §4.11). Append-only: never updated or deleted in code. */
@Entity("audit_logs")
@Index("idx_audit_logs_created_at", ["createdAt"])
@Index("idx_audit_logs_action", ["action"])
export class AuditLog {
  @PrimaryGeneratedColumn("identity", { type: "bigint", generatedIdentity: "ALWAYS" })
  id: string;

  @Column({ type: "enum", enum: enumValues(AuditAction), enumName: "audit_action" })
  action: AuditAction;

  @ManyToOne(() => User, { onDelete: "RESTRICT", nullable: false })
  @JoinColumn({ name: "actor_id" })
  actor: User;

  @Column({ type: "int" })
  actorId: number;

  /** `loan`, `fine`, `user`, `policy`. */
  @Column({ type: "varchar", length: 30 })
  entityType: string;

  @Column({ type: "int", nullable: true })
  entityId: number | null;

  @Column({ type: "jsonb", nullable: true })
  details: Record<string, unknown> | null;

  @CreatedAtColumn()
  createdAt: Date;
}
