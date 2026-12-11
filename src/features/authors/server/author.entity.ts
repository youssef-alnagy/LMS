import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";
import { CreatedAtColumn, UpdatedAtColumn } from "@/lib/database/columns";

/** SRS Author (DATABASE_DESIGN §4.3). Trigram index on name is added in the migration. */
@Entity("authors")
export class Author {
  @PrimaryGeneratedColumn("identity", { generatedIdentity: "ALWAYS" })
  id: number;

  @Column({ type: "varchar", length: 150 })
  name: string;

  @Column({ type: "text", nullable: true })
  biography: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  nationality: string | null;

  @Column({ type: "smallint", nullable: true })
  birthYear: number | null;

  @Column({ type: "smallint", nullable: true })
  deathYear: number | null;

  /** One notable achievement per line. */
  @Column({ type: "text", nullable: true })
  achievements: string | null;

  @CreatedAtColumn()
  createdAt: Date;

  @UpdatedAtColumn()
  updatedAt: Date;
}
