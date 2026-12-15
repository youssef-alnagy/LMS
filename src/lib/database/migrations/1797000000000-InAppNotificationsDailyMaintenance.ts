import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * D-48 / D-49: notifications are in-app only (no e-mail delivery column), and the scheduled maintenance
 * runs once per library day, recorded in `maintenance_daily_runs` so restarts and other instances never
 * repeat a completed day.
 */
export class InAppNotificationsDailyMaintenance1797000000000 implements MigrationInterface {
    name = 'InAppNotificationsDailyMaintenance1797000000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "notifications" DROP COLUMN "email_sent_at"
        `);
        await queryRunner.query(`
            CREATE TABLE "maintenance_daily_runs" (
                "run_date" date NOT NULL,
                "completed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_d52ef06c35d159fe5b9b7db5708" PRIMARY KEY ("run_date")
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP TABLE "maintenance_daily_runs"
        `);
        await queryRunner.query(`
            ALTER TABLE "notifications"
            ADD "email_sent_at" TIMESTAMP WITH TIME ZONE
        `);
    }
}
