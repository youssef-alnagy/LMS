import { MigrationInterface, QueryRunner } from "typeorm";

export class AddBookCoverUrl1796978321589 implements MigrationInterface {
  name = "AddBookCoverUrl1796978321589";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "books"
            ADD "cover_url" character varying(500)
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "books" DROP COLUMN "cover_url"
        `);
  }
}
