import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { NotificationType, enumValues } from "@/enums";
import { User } from "@/features/users/server/user.entity";
import { CreatedAtColumn } from "@/lib/database/columns";

/** SRS Notification (DATABASE_DESIGN §4.9). Message rendered once in the recipient's language (D-17). */
@Entity("notifications")
@Index("idx_notifications_user_read_created", ["userId", "isRead", "createdAt"])
export class Notification {
  @PrimaryGeneratedColumn("identity", { generatedIdentity: "ALWAYS" })
  id: number;

  @ManyToOne(() => User, { onDelete: "CASCADE", nullable: false })
  @JoinColumn({ name: "user_id" })
  user: User;

  @Column({ type: "int" })
  userId: number;

  @Column({ type: "enum", enum: enumValues(NotificationType), enumName: "notification_type" })
  type: NotificationType;

  @Column({ type: "varchar", length: 500 })
  message: string;

  /** In-app path without locale, e.g. `/my/loans`. */
  @Column({ type: "varchar", length: 300, nullable: true })
  link: string | null;

  @Column({ type: "boolean", default: false })
  isRead: boolean;

  @Column({ type: "timestamptz", nullable: true })
  emailSentAt: Date | null;

  @CreatedAtColumn()
  createdAt: Date;
}
