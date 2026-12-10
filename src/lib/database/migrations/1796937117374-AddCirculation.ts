import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddCirculation1796937117374 implements MigrationInterface {
  name = "AddCirculation1796937117374";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TYPE "public"."loan_status" AS ENUM('ACTIVE', 'OVERDUE', 'RETURNED')
        `);
    await queryRunner.query(`
            CREATE TABLE "loans" (
                "id" integer GENERATED ALWAYS AS IDENTITY NOT NULL,
                "book_id" integer NOT NULL,
                "member_id" integer NOT NULL,
                "issued_by_id" integer NOT NULL,
                "issue_date" date NOT NULL,
                "due_date" date NOT NULL,
                "return_date" date,
                "renewal_count" smallint NOT NULL DEFAULT '0',
                "status" "public"."loan_status" NOT NULL DEFAULT 'ACTIVE',
                "due_reminder_sent_at" TIMESTAMP WITH TIME ZONE,
                "overdue_notified_at" TIMESTAMP WITH TIME ZONE,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_5c6942c1e13e4de135c5203ee61" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_loans_issue_date" ON "loans" ("issue_date")
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_loans_status_due_date" ON "loans" ("status", "due_date")
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_loans_book_status" ON "loans" ("book_id", "status")
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_loans_member_status" ON "loans" ("member_id", "status")
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."fine_status" AS ENUM('UNPAID', 'PAID', 'WAIVED')
        `);
    await queryRunner.query(`
            CREATE TABLE "fines" (
                "id" integer GENERATED ALWAYS AS IDENTITY NOT NULL,
                "loan_id" integer NOT NULL,
                "member_id" integer NOT NULL,
                "amount" numeric(10, 2) NOT NULL,
                "reason" character varying(255) NOT NULL,
                "status" "public"."fine_status" NOT NULL DEFAULT 'UNPAID',
                "paid_at" TIMESTAMP WITH TIME ZONE,
                "collected_by_id" integer,
                "waived_at" TIMESTAMP WITH TIME ZONE,
                "waived_by_id" integer,
                "waiver_reason" character varying(500),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "REL_59c37165a057c5475c272aaafa" UNIQUE ("loan_id"),
                CONSTRAINT "chk_fines_amount_positive" CHECK ("amount" > 0),
                CONSTRAINT "PK_b706344bc8943ab7a88ed5d312e" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "uq_fines_loan" ON "fines" ("loan_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_fines_paid_at" ON "fines" ("paid_at")
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_fines_member_status" ON "fines" ("member_id", "status")
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."notification_type" AS ENUM(
                'LOAN_ISSUED',
                'LOAN_DUE_SOON',
                'LOAN_OVERDUE',
                'RESERVATION_READY',
                'FINE_CREATED'
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "notifications" (
                "id" integer GENERATED ALWAYS AS IDENTITY NOT NULL,
                "user_id" integer NOT NULL,
                "type" "public"."notification_type" NOT NULL,
                "message" character varying(500) NOT NULL,
                "link" character varying(300),
                "is_read" boolean NOT NULL DEFAULT false,
                "email_sent_at" TIMESTAMP WITH TIME ZONE,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_6a72c3c0f683f6462415e653c3a" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_notifications_user_read_created" ON "notifications" ("user_id", "is_read", "created_at")
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."reservation_status" AS ENUM(
                'PENDING',
                'READY',
                'FULFILLED',
                'CANCELLED',
                'EXPIRED'
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "reservations" (
                "id" integer GENERATED ALWAYS AS IDENTITY NOT NULL,
                "book_id" integer NOT NULL,
                "member_id" integer NOT NULL,
                "reserved_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "expires_at" TIMESTAMP WITH TIME ZONE,
                "status" "public"."reservation_status" NOT NULL DEFAULT 'PENDING',
                "loan_id" integer,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_da95cef71b617ac35dc5bcda243" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_reservations_member_status" ON "reservations" ("member_id", "status")
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_reservations_status_expires" ON "reservations" ("status", "expires_at")
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_reservations_queue" ON "reservations" ("book_id", "status", "reserved_at")
        `);
    await queryRunner.query(`
            ALTER TABLE "loans"
            ADD CONSTRAINT "FK_09b09d3d1b8e33c0f8dd4cafa48" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "loans"
            ADD CONSTRAINT "FK_7f4f9757fb65bb6aad252ea1f76" FOREIGN KEY ("member_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "loans"
            ADD CONSTRAINT "FK_c057bd5b53484f5f60b52b362fd" FOREIGN KEY ("issued_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "fines"
            ADD CONSTRAINT "FK_59c37165a057c5475c272aaafaa" FOREIGN KEY ("loan_id") REFERENCES "loans"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "fines"
            ADD CONSTRAINT "FK_a441515a2dd720566ead9a5e4d9" FOREIGN KEY ("member_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "fines"
            ADD CONSTRAINT "FK_9fb49395d78b9c868750d0ad010" FOREIGN KEY ("collected_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "fines"
            ADD CONSTRAINT "FK_c8eedfa439c10745309aeaa0ba8" FOREIGN KEY ("waived_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "notifications"
            ADD CONSTRAINT "FK_9a8a82462cab47c73d25f49261f" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "reservations"
            ADD CONSTRAINT "FK_ba6032a12f831ebf8cc3bc69c45" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "reservations"
            ADD CONSTRAINT "FK_366cb339a0378ef3e9f5867e28d" FOREIGN KEY ("member_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "reservations"
            ADD CONSTRAINT "FK_88c1d5c23434787e30a167e630e" FOREIGN KEY ("loan_id") REFERENCES "loans"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
    // BR-09: one open (PENDING/READY) reservation per member per book.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_reservations_open_per_member" ON "reservations" ("book_id", "member_id") WHERE "status" IN ('PENDING', 'READY')`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."uq_reservations_open_per_member"`);
    await queryRunner.query(`
            ALTER TABLE "reservations" DROP CONSTRAINT "FK_88c1d5c23434787e30a167e630e"
        `);
    await queryRunner.query(`
            ALTER TABLE "reservations" DROP CONSTRAINT "FK_366cb339a0378ef3e9f5867e28d"
        `);
    await queryRunner.query(`
            ALTER TABLE "reservations" DROP CONSTRAINT "FK_ba6032a12f831ebf8cc3bc69c45"
        `);
    await queryRunner.query(`
            ALTER TABLE "notifications" DROP CONSTRAINT "FK_9a8a82462cab47c73d25f49261f"
        `);
    await queryRunner.query(`
            ALTER TABLE "fines" DROP CONSTRAINT "FK_c8eedfa439c10745309aeaa0ba8"
        `);
    await queryRunner.query(`
            ALTER TABLE "fines" DROP CONSTRAINT "FK_9fb49395d78b9c868750d0ad010"
        `);
    await queryRunner.query(`
            ALTER TABLE "fines" DROP CONSTRAINT "FK_a441515a2dd720566ead9a5e4d9"
        `);
    await queryRunner.query(`
            ALTER TABLE "fines" DROP CONSTRAINT "FK_59c37165a057c5475c272aaafaa"
        `);
    await queryRunner.query(`
            ALTER TABLE "loans" DROP CONSTRAINT "FK_c057bd5b53484f5f60b52b362fd"
        `);
    await queryRunner.query(`
            ALTER TABLE "loans" DROP CONSTRAINT "FK_7f4f9757fb65bb6aad252ea1f76"
        `);
    await queryRunner.query(`
            ALTER TABLE "loans" DROP CONSTRAINT "FK_09b09d3d1b8e33c0f8dd4cafa48"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_reservations_queue"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_reservations_status_expires"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_reservations_member_status"
        `);
    await queryRunner.query(`
            DROP TABLE "reservations"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."reservation_status"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_notifications_user_read_created"
        `);
    await queryRunner.query(`
            DROP TABLE "notifications"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."notification_type"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_fines_member_status"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_fines_paid_at"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."uq_fines_loan"
        `);
    await queryRunner.query(`
            DROP TABLE "fines"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."fine_status"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_loans_member_status"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_loans_book_status"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_loans_status_due_date"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_loans_issue_date"
        `);
    await queryRunner.query(`
            DROP TABLE "loans"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."loan_status"
        `);
  }
}
