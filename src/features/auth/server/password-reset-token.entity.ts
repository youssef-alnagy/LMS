import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from "typeorm";
import { User } from "@/features/users/server/user.entity";
import { CreatedAtColumn } from "@/lib/database/columns";

/** Single-use password reset token (FR-04, D-08). Only the SHA-256 of the token is stored. */
@Entity("password_reset_tokens")
export class PasswordResetToken {
  @PrimaryGeneratedColumn("identity", { generatedIdentity: "ALWAYS" })
  id: number;

  @Index("idx_password_reset_tokens_user")
  @Column({ type: "int" })
  userId: number;

  @ManyToOne(() => User, { onDelete: "CASCADE", nullable: false })
  @JoinColumn({ name: "user_id" })
  user: Relation<User>;

  /** SHA-256 hex of the random 32-byte token; the raw token only exists in the link handed out by staff. */
  @Index("uq_password_reset_tokens_hash", { unique: true })
  @Column({ type: "char", length: 64 })
  tokenHash: string;

  @Column({ type: "timestamptz" })
  expiresAt: Date;

  @Column({ type: "timestamptz", nullable: true })
  usedAt: Date | null;

  @CreatedAtColumn()
  createdAt: Date;
}
