import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { Author } from "@/features/authors/server/author.entity";
import { Category } from "@/features/categories/server/category.entity";
import { CreatedAtColumn, UpdatedAtColumn } from "@/lib/database/columns";

/**
 * SRS Book (DATABASE_DESIGN §4.4). Copies are counts; `availableCopies` is maintained by the
 * loans/reservations services under a row lock. Trigram index on title and the partial
 * catalogue index are added in the migration.
 */
@Entity("books")
@Check("chk_books_total_copies", `"total_copies" >= 1`)
@Check("chk_books_available_copies", `"available_copies" >= 0 AND "available_copies" <= "total_copies"`)
@Index("idx_books_category", ["categoryId"])
@Index("idx_books_language", ["language"])
@Index("idx_books_publication_year", ["publicationYear"])
export class Book {
  @PrimaryGeneratedColumn("identity", { generatedIdentity: "ALWAYS" })
  id: number;

  @Column({ type: "varchar", length: 300 })
  title: string;

  /** Normalised: digits and `X`, no hyphens. */
  @Index("uq_books_isbn", { unique: true })
  @Column({ type: "varchar", length: 13 })
  isbn: string;

  @Column({ type: "varchar", length: 200, nullable: true })
  publisher: string | null;

  @Column({ type: "smallint", nullable: true })
  publicationYear: number | null;

  /** ISO 639-1 code from BOOK_LANGUAGES. */
  @Column({ type: "varchar", length: 10 })
  language: string;

  @Column({ type: "text", nullable: true })
  description: string | null;

  /** Optional cover image: an `https://` URL or a site-relative `/covers/…` path. */
  @Column({ type: "varchar", length: 500, nullable: true })
  coverUrl: string | null;

  @ManyToOne(() => Category, { onDelete: "RESTRICT", nullable: false })
  @JoinColumn({ name: "category_id" })
  category: Category;

  @Column({ type: "int" })
  categoryId: number;

  @ManyToMany(() => Author)
  @JoinTable({
    name: "book_authors",
    joinColumn: { name: "book_id", referencedColumnName: "id" },
    inverseJoinColumn: { name: "author_id", referencedColumnName: "id" },
  })
  authors: Author[];

  @Column({ type: "int" })
  totalCopies: number;

  @Column({ type: "int" })
  availableCopies: number;

  @Column({ type: "timestamptz", nullable: true })
  archivedAt: Date | null;

  @CreatedAtColumn()
  createdAt: Date;

  @UpdatedAtColumn()
  updatedAt: Date;
}
