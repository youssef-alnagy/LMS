import type { MigrationInterface, QueryRunner } from "typeorm";

/** D-20: category names are unique regardless of letter case (service check + this index for races). */
export class CategoryNameCaseInsensitive1796936900000 implements MigrationInterface {
  name = "CategoryNameCaseInsensitive1796936900000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_categories_name_ci" ON "categories" (lower("name"))`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."uq_categories_name_ci"`);
  }
}
