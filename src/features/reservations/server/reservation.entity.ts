import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { ReservationStatus, enumValues } from "@/enums";
import { Book } from "@/features/books/server/book.entity";
import { Loan } from "@/features/loans/server/loan.entity";
import { User } from "@/features/users/server/user.entity";
import { CreatedAtColumn, UpdatedAtColumn } from "@/lib/database/columns";

/**
 * SRS Reservation (DATABASE_DESIGN §4.7). Queue order = (reservedAt, id). The partial unique
 * index "one open reservation per member per book" (BR-09) is created in the migration.
 */
@Entity("reservations")
@Index("idx_reservations_queue", ["bookId", "status", "reservedAt"])
@Index("idx_reservations_status_expires", ["status", "expiresAt"])
@Index("idx_reservations_member_status", ["memberId", "status"])
export class Reservation {
  @PrimaryGeneratedColumn("identity", { generatedIdentity: "ALWAYS" })
  id: number;

  @ManyToOne(() => Book, { onDelete: "RESTRICT", nullable: false })
  @JoinColumn({ name: "book_id" })
  book: Book;

  @Column({ type: "int" })
  bookId: number;

  @ManyToOne(() => User, { onDelete: "RESTRICT", nullable: false })
  @JoinColumn({ name: "member_id" })
  member: User;

  @Column({ type: "int" })
  memberId: number;

  @Column({ type: "timestamptz", default: () => "now()" })
  reservedAt: Date;

  /** Set only when the reservation becomes READY: now + hold days (FR-29/30). */
  @Column({ type: "timestamptz", nullable: true })
  expiresAt: Date | null;

  @Column({
    type: "enum",
    enum: enumValues(ReservationStatus),
    enumName: "reservation_status",
    default: ReservationStatus.PENDING,
  })
  status: ReservationStatus;

  @ManyToOne(() => Loan, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "loan_id" })
  loan: Loan | null;

  @Column({ type: "int", nullable: true })
  loanId: number | null;

  @CreatedAtColumn()
  createdAt: Date;

  @UpdatedAtColumn()
  updatedAt: Date;
}
