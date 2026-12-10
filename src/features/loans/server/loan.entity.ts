import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { LoanStatus, enumValues } from "@/enums";
import { Book } from "@/features/books/server/book.entity";
import { User } from "@/features/users/server/user.entity";
import { CreatedAtColumn, UpdatedAtColumn } from "@/lib/database/columns";

/** SRS Loan (DATABASE_DESIGN §4.6). `id` is the loan number used at the return desk. */
@Entity("loans")
@Index("idx_loans_member_status", ["memberId", "status"])
@Index("idx_loans_book_status", ["bookId", "status"])
@Index("idx_loans_status_due_date", ["status", "dueDate"])
@Index("idx_loans_issue_date", ["issueDate"])
export class Loan {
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

  @ManyToOne(() => User, { onDelete: "RESTRICT", nullable: false })
  @JoinColumn({ name: "issued_by_id" })
  issuedBy: User;

  @Column({ type: "int" })
  issuedById: number;

  /** Library-local calendar date `YYYY-MM-DD` (D-10). */
  @Column({ type: "date" })
  issueDate: string;

  @Column({ type: "date" })
  dueDate: string;

  @Column({ type: "date", nullable: true })
  returnDate: string | null;

  @Column({ type: "smallint", default: 0 })
  renewalCount: number;

  @Column({ type: "enum", enum: enumValues(LoanStatus), enumName: "loan_status", default: LoanStatus.ACTIVE })
  status: LoanStatus;

  @Column({ type: "timestamptz", nullable: true })
  dueReminderSentAt: Date | null;

  @Column({ type: "timestamptz", nullable: true })
  overdueNotifiedAt: Date | null;

  @CreatedAtColumn()
  createdAt: Date;

  @UpdatedAtColumn()
  updatedAt: Date;
}
