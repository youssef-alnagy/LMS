import type { MigrationInterface, QueryRunner } from "typeorm";

/** FR-42 audit trail (DATABASE_DESIGN §4.11). Generated, then trimmed to the audit_logs changes only. */
export class AddAuditLogs1796936446844 implements MigrationInterface {
  name = "AddAuditLogs1796936446844";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."audit_action" AS ENUM('LOAN_ISSUED', 'LOAN_RETURNED', 'FINE_WAIVED', 'ROLE_CHANGED', 'POLICY_CHANGED')`,
    );
    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
        "action" "public"."audit_action" NOT NULL,
        "actor_id" integer NOT NULL,
        "entity_type" character varying(30) NOT NULL,
        "entity_id" integer,
        "details" jsonb,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_1bb179d048bbc581caa3b013439" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE INDEX "idx_audit_logs_action" ON "audit_logs" ("action")`);
    await queryRunner.query(`CREATE INDEX "idx_audit_logs_created_at" ON "audit_logs" ("created_at")`);
    await queryRunner.query(
      `ALTER TABLE "audit_logs" ADD CONSTRAINT "FK_177183f29f438c488b5e8510cdb" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "audit_logs" DROP CONSTRAINT "FK_177183f29f438c488b5e8510cdb"`);
    await queryRunner.query(`DROP INDEX "public"."idx_audit_logs_created_at"`);
    await queryRunner.query(`DROP INDEX "public"."idx_audit_logs_action"`);
    await queryRunner.query(`DROP TABLE "audit_logs"`);
    await queryRunner.query(`DROP TYPE "public"."audit_action"`);
  }
}
