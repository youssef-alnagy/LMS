import "server-only";
import type { EntityManager, SelectQueryBuilder } from "typeorm";
import { FineStatus, LoanStatus, UserRole } from "@/enums";
import { Fine } from "@/features/fines/server/fine.entity";
import { toFineDto } from "@/features/fines/server/fines.mapper";
import { loanQuery, toLoanDto } from "@/features/loans/server/loans.mapper";
import { Loan } from "@/features/loans/server/loan.entity";
import { User } from "@/features/users/server/user.entity";
import { toUserProfile } from "@/features/users/server/user.mapper";
import { env } from "@/lib/config/env";
import { getDataSource } from "@/lib/database/database";
import { calendarDateIn } from "@/lib/dates";
import { formatMoney, sumMoney } from "@/lib/money";
import type { ReportType } from "../reports.schemas";
import type {
  FinesCollectedReport,
  LoansReport,
  MostBorrowedReport,
  NewMembersReport,
  ReportResult,
} from "../reports.types";

export interface ReportRangeParams {
  from: string;
  to: string;
}

const DEFAULT_LIMIT = 10;

async function executor(manager?: EntityManager): Promise<EntityManager> {
  return manager ?? (await getDataSource()).manager;
}

/**
 * Inclusive calendar-date range over a `timestamptz` column, in the library timezone: from the
 * start of `from` up to (excluding) the start of the day after `to`. `:rangeFrom` / `:rangeTo` /
 * `:rangeTz` are bound by `withTimestampRange`.
 */
function timestampRangeClause(column: string): string {
  return (
    `${column} >= CAST(:rangeFrom AS date)::timestamp AT TIME ZONE :rangeTz ` +
    `AND ${column} < (CAST(:rangeTo AS date) + 1)::timestamp AT TIME ZONE :rangeTz`
  );
}

function withTimestampRange<T extends object>(qb: SelectQueryBuilder<T>, column: string, range: ReportRangeParams) {
  return qb
    .andWhere(timestampRangeClause(column))
    .setParameters({ rangeFrom: range.from, rangeTo: range.to, rangeTz: env.libraryTimezone });
}

/** FR-39 reports. Ranges are inclusive calendar dates in the library timezone (S-08). */
class ReportsService {
  /** Runs the report named by `type` (export and print page share this entry point). */
  async generate(type: ReportType, range: ReportRangeParams): Promise<ReportResult> {
    switch (type) {
      case "most-borrowed":
        return { type, report: await this.mostBorrowed(range) };
      case "loans":
        return { type, report: await this.loans(range) };
      case "fines-collected":
        return { type, report: await this.finesCollected(range) };
      case "new-members":
        return { type, report: await this.newMembers(range) };
    }
  }

  /** Loans **issued** in range, grouped by book; top `limit` by count, then title. */
  async mostBorrowed(range: ReportRangeParams, limit: number = DEFAULT_LIMIT): Promise<MostBorrowedReport> {
    const manager = await executor();
    const raw = await manager
      .getRepository(Loan)
      .createQueryBuilder("l")
      .innerJoin("l.book", "b")
      .select("b.id", "bookId")
      .addSelect("b.title", "title")
      .addSelect("b.isbn", "isbn")
      .addSelect("COUNT(l.id)", "loanCount")
      .where("l.issueDate >= :from AND l.issueDate <= :to", range)
      .groupBy("b.id")
      .orderBy('"loanCount"', "DESC")
      .addOrderBy("b.title", "ASC")
      .addOrderBy("b.id", "ASC")
      .limit(limit)
      .getRawMany<{ bookId: number; title: string; isbn: string; loanCount: string }>();
    return {
      ...range,
      rows: raw.map((row) => ({
        bookId: Number(row.bookId),
        title: row.title,
        isbn: row.isbn,
        loanCount: Number(row.loanCount),
      })),
    };
  }

  /** Loans currently ACTIVE/OVERDUE whose issue date is in range, split by the shared overdue notion. */
  async loans(range: ReportRangeParams): Promise<LoansReport> {
    const manager = await executor();
    const today = calendarDateIn(env.libraryTimezone);
    const loans = await loanQuery(manager)
      .where("l.status IN (:...statuses)", { statuses: [LoanStatus.ACTIVE, LoanStatus.OVERDUE] })
      .andWhere("l.issueDate >= :from AND l.issueDate <= :to", range)
      .orderBy("l.issueDate", "ASC")
      .addOrderBy("l.id", "ASC")
      .getMany();
    const dtos = loans.map((loan) => toLoanDto(loan, today));
    const overdue = dtos.filter((loan) => loan.isOverdue);
    const active = dtos.filter((loan) => !loan.isOverdue);
    return { ...range, active, overdue, totals: { active: active.length, overdue: overdue.length } };
  }

  /** PAID fines whose `paid_at` falls in range; `total` is an exact decimal sum. */
  async finesCollected(range: ReportRangeParams): Promise<FinesCollectedReport> {
    const manager = await executor();
    const qb = manager
      .getRepository(Fine)
      .createQueryBuilder("f")
      .innerJoin("f.loan", "l")
      .innerJoin("l.book", "b")
      .innerJoin("f.member", "m")
      .addSelect(["l.id", "b.id", "b.title", "m.id", "m.fullName"])
      .where("f.status = :paid", { paid: FineStatus.PAID });
    const fines = await withTimestampRange(qb, "f.paidAt", range).orderBy("f.paidAt", "ASC").addOrderBy("f.id", "ASC").getMany();
    return { ...range, rows: fines.map(toFineDto), total: formatMoney(sumMoney(fines.map((fine) => fine.amount))) };
  }

  /** Members registered (users.created_at) in range. */
  async newMembers(range: ReportRangeParams): Promise<NewMembersReport> {
    const manager = await executor();
    const qb = manager
      .getRepository(User)
      .createQueryBuilder("u")
      .where("u.role = :role", { role: UserRole.MEMBER });
    const users = await withTimestampRange(qb, "u.createdAt", range).orderBy("u.createdAt", "ASC").addOrderBy("u.id", "ASC").getMany();
    return { ...range, rows: users.map(toUserProfile), count: users.length };
  }
}

export const reportsService = new ReportsService();
