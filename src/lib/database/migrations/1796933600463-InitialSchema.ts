import type { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1796933600463 implements MigrationInterface {
    name = 'InitialSchema1796933600463'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Trigram indexes power keyword search (NFR-02).
        await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
        await queryRunner.query(`
            CREATE TYPE "public"."user_role" AS ENUM('ADMIN', 'LIBRARIAN', 'MEMBER')
        `);
        await queryRunner.query(`
            CREATE TYPE "public"."user_status" AS ENUM('PENDING', 'ACTIVE', 'SUSPENDED', 'DEACTIVATED')
        `);
        await queryRunner.query(`
            CREATE TYPE "public"."language_code" AS ENUM('ar', 'en')
        `);
        await queryRunner.query(`
            CREATE TABLE "users" (
                "id" integer GENERATED ALWAYS AS IDENTITY NOT NULL,
                "full_name" character varying(150) NOT NULL,
                "email" character varying(254) NOT NULL,
                "password_hash" character varying(255) NOT NULL,
                "phone" character varying(30),
                "role" "public"."user_role" NOT NULL,
                "status" "public"."user_status" NOT NULL DEFAULT 'PENDING',
                "preferred_language" "public"."language_code" NOT NULL DEFAULT 'ar',
                "failed_login_attempts" smallint NOT NULL DEFAULT '0',
                "locked_until" TIMESTAMP WITH TIME ZONE,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "uq_users_email" ON "users" ("email")
        `);
        await queryRunner.query(`
            CREATE INDEX "idx_users_role_status" ON "users" ("role", "status")
        `);
        await queryRunner.query(`
            CREATE INDEX "idx_users_full_name_trgm" ON "users" USING gin ("full_name" gin_trgm_ops)
        `);
        await queryRunner.query(`
            CREATE TABLE "policy_settings" (
                "id" smallint NOT NULL DEFAULT '1',
                "loan_period_days" smallint NOT NULL DEFAULT '14',
                "max_active_loans" smallint NOT NULL DEFAULT '5',
                "max_renewals" smallint NOT NULL DEFAULT '2',
                "daily_fine_rate" numeric(10, 2) NOT NULL DEFAULT '2.00',
                "fine_cap" numeric(10, 2) NOT NULL DEFAULT '100.00',
                "reservation_hold_days" smallint NOT NULL DEFAULT '3',
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_by_id" integer,
                CONSTRAINT "chk_policy_settings_fine_cap" CHECK (fine_cap >= daily_fine_rate),
                CONSTRAINT "chk_policy_settings_singleton" CHECK (id = 1),
                CONSTRAINT "PK_813f75ae4e1a45b3d9928b370ce" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            ALTER TABLE "policy_settings"
            ADD CONSTRAINT "FK_baa84589cdc7efac323ae62cd35" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "policy_settings" DROP CONSTRAINT "FK_baa84589cdc7efac323ae62cd35"
        `);
        await queryRunner.query(`
            DROP TABLE "policy_settings"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."idx_users_full_name_trgm"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."idx_users_role_status"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."uq_users_email"
        `);
        await queryRunner.query(`
            DROP TABLE "users"
        `);
        await queryRunner.query(`
            DROP TYPE "public"."language_code"
        `);
        await queryRunner.query(`
            DROP TYPE "public"."user_status"
        `);
        await queryRunner.query(`
            DROP TYPE "public"."user_role"
        `);
    }

}
