import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { Language, UserRole, UserStatus, enumValues } from "@/enums";
import { CreatedAtColumn, UpdatedAtColumn } from "@/lib/database/columns";

/** SRS User (ERD Fig. 1). One table for Admin, Librarian and Member (DATABASE_DESIGN §4.1). */
@Entity("users")
@Index("idx_users_role_status", ["role", "status"])
export class User {
  @PrimaryGeneratedColumn("identity", { generatedIdentity: "ALWAYS" })
  id: number;

  @Column({ type: "varchar", length: 150 })
  fullName: string;

  /** Stored lower-cased; unique. */
  @Index("uq_users_email", { unique: true })
  @Column({ type: "varchar", length: 254 })
  email: string;

  @Column({ type: "varchar", length: 255, select: false })
  passwordHash: string;

  @Column({ type: "varchar", length: 30, nullable: true })
  phone: string | null;

  @Column({ type: "enum", enum: enumValues(UserRole), enumName: "user_role" })
  role: UserRole;

  @Column({ type: "enum", enum: enumValues(UserStatus), enumName: "user_status", default: UserStatus.PENDING })
  status: UserStatus;

  @Column({ type: "enum", enum: enumValues(Language), enumName: "language_code", default: Language.AR })
  preferredLanguage: Language;

  @Column({ type: "smallint", default: 0 })
  failedLoginAttempts: number;

  @Column({ type: "timestamptz", nullable: true })
  lockedUntil: Date | null;

  @CreatedAtColumn()
  createdAt: Date;

  @UpdatedAtColumn()
  updatedAt: Date;
}
