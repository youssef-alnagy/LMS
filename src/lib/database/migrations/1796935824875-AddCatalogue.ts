import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddCatalogue1796935824875 implements MigrationInterface {
  name = "AddCatalogue1796935824875";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "authors" (
                "id" integer GENERATED ALWAYS AS IDENTITY NOT NULL,
                "name" character varying(150) NOT NULL,
                "biography" text,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_d2ed02fabd9b52847ccb85e6b88" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "categories" (
                "id" integer GENERATED ALWAYS AS IDENTITY NOT NULL,
                "name" character varying(100) NOT NULL,
                "description" text,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_24dbc6126a28ff948da33e97d3b" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "uq_categories_name" ON "categories" ("name")
        `);
    await queryRunner.query(`
            CREATE TABLE "books" (
                "id" integer GENERATED ALWAYS AS IDENTITY NOT NULL,
                "title" character varying(300) NOT NULL,
                "isbn" character varying(13) NOT NULL,
                "publisher" character varying(200),
                "publication_year" smallint,
                "language" character varying(10) NOT NULL,
                "description" text,
                "category_id" integer NOT NULL,
                "total_copies" integer NOT NULL,
                "available_copies" integer NOT NULL,
                "archived_at" TIMESTAMP WITH TIME ZONE,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "chk_books_available_copies" CHECK (
                    "available_copies" >= 0
                    AND "available_copies" <= "total_copies"
                ),
                CONSTRAINT "chk_books_total_copies" CHECK ("total_copies" >= 1),
                CONSTRAINT "PK_f3f2f25a099d24e12545b70b022" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "uq_books_isbn" ON "books" ("isbn")
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_books_publication_year" ON "books" ("publication_year")
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_books_language" ON "books" ("language")
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_books_category" ON "books" ("category_id")
        `);
    await queryRunner.query(`
            CREATE TABLE "book_authors" (
                "book_id" integer NOT NULL,
                "author_id" integer NOT NULL,
                CONSTRAINT "PK_75172094a131109db714f4f2bc7" PRIMARY KEY ("book_id", "author_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_1d68802baf370cd6818cad7a50" ON "book_authors" ("book_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_6fb8ac32a0a0bbca076b2cf7c5" ON "book_authors" ("author_id")
        `);
    await queryRunner.query(`
            ALTER TABLE "books"
            ADD CONSTRAINT "FK_46f5b35b90175a660f99810bc97" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "book_authors"
            ADD CONSTRAINT "FK_1d68802baf370cd6818cad7a503" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE
        `);
    await queryRunner.query(`
            ALTER TABLE "book_authors"
            ADD CONSTRAINT "FK_6fb8ac32a0a0bbca076b2cf7c5a" FOREIGN KEY ("author_id") REFERENCES "authors"("id") ON DELETE RESTRICT ON UPDATE CASCADE
        `);
    // Search indexes (FR-14): trigram on title and author name; partial index for the public catalogue.
    await queryRunner.query(
      `CREATE INDEX "idx_books_title_trgm" ON "books" USING gin ("title" gin_trgm_ops)`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_authors_name_trgm" ON "authors" USING gin ("name" gin_trgm_ops)`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_books_catalogue" ON "books" ("title") WHERE "archived_at" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."idx_books_catalogue"`);
    await queryRunner.query(`DROP INDEX "public"."idx_authors_name_trgm"`);
    await queryRunner.query(`DROP INDEX "public"."idx_books_title_trgm"`);
    await queryRunner.query(`
            ALTER TABLE "book_authors" DROP CONSTRAINT "FK_6fb8ac32a0a0bbca076b2cf7c5a"
        `);
    await queryRunner.query(`
            ALTER TABLE "book_authors" DROP CONSTRAINT "FK_1d68802baf370cd6818cad7a503"
        `);
    await queryRunner.query(`
            ALTER TABLE "books" DROP CONSTRAINT "FK_46f5b35b90175a660f99810bc97"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_6fb8ac32a0a0bbca076b2cf7c5"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_1d68802baf370cd6818cad7a50"
        `);
    await queryRunner.query(`
            DROP TABLE "book_authors"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_books_category"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_books_language"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_books_publication_year"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."uq_books_isbn"
        `);
    await queryRunner.query(`
            DROP TABLE "books"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."uq_categories_name"
        `);
    await queryRunner.query(`
            DROP TABLE "categories"
        `);
    await queryRunner.query(`
            DROP TABLE "authors"
        `);
  }
}
