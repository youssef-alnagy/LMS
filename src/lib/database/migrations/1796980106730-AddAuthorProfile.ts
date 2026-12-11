import { MigrationInterface, QueryRunner } from "typeorm";

export class AddAuthorProfile1796980106730 implements MigrationInterface {
    name = 'AddAuthorProfile1796980106730'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "authors"
            ADD "nationality" character varying(100)
        `);
        await queryRunner.query(`
            ALTER TABLE "authors"
            ADD "birth_year" smallint
        `);
        await queryRunner.query(`
            ALTER TABLE "authors"
            ADD "death_year" smallint
        `);
        await queryRunner.query(`
            ALTER TABLE "authors"
            ADD "achievements" text
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "authors" DROP COLUMN "achievements"
        `);
        await queryRunner.query(`
            ALTER TABLE "authors" DROP COLUMN "death_year"
        `);
        await queryRunner.query(`
            ALTER TABLE "authors" DROP COLUMN "birth_year"
        `);
        await queryRunner.query(`
            ALTER TABLE "authors" DROP COLUMN "nationality"
        `);
    }

}
