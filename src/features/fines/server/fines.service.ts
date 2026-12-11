import "server-only";
import type { EntityManager, SelectQueryBuilder } from "typeorm";
import { AuditAction, FineStatus } from "@/enums";
import { auditLogService } from "@/features/audit-log/server/audit-log.service";
import { notify } from "@/features/notifications/server/notifications.service";
import { User } from "@/features/users/server/user.entity";
import { toPage } from "@/lib/database/base.service";
import { getDataSource } from "@/lib/database/database";
import { containsPattern } from "@/lib/database/search";
import { withTransaction } from "@/lib/database/transaction";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import { serverTranslator } from "@/lib/http/translator";
import type { PaginatedResponse } from "@/types/api";
import { toFineDto } from "./fines.mapper";
import { Fine } from "./fine.entity";
import type { ListFinesParams, MyFinesParams } from "../fines.schemas";
import type { FineDto, MyFinesResponse } from "../fines.types";

type AfterCommit = (task: () => Promise<void> | void) => void;
type SortColumn = "createdAt" | "amount" | "paidAt";
/** Digits-only terms up to 9 chars fit an int4 id (loan numbers). */
const ID_TERM = /^\d{1,9}$/;

async function executor(manager?: EntityManager): Promise<EntityManager> {
  return manager ?? (await getDataSource()).manager;
}

/** Fines joined to their member and (loan →) book, selecting only what the DTO shows. */
function fineQuery(manager: EntityManager): SelectQueryBuilder<Fine> {
  return manager
    .getRepository(Fine)
    .createQueryBuilder("f")
    .innerJoin("f.loan", "l")
    .innerJoin("l.book", "b")
    .innerJoin("f.member", "m")
    .addSelect(["l.id", "b.id", "b.title", "m.id", "m.fullName"]);
}

/** FR-32…35: fine creation (return flow), desk lists, cash collection and Admin waiver. */
class FinesService {
  /**
   * FR-32: creates the (single) fine of a returned loan with the reason in the member's language
   * and notifies them. Caller guarantees `amount` is chargeable and holds the loan/book locks.
   */
  async createForReturn(
    manager: EntityManager,
    afterCommit: AfterCommit,
    input: { loanId: number; memberId: number; bookId: number; bookTitle: string; amount: string; daysLate: number },
  ): Promise<FineDto> {
    const member = await manager.getRepository(User).findOneByOrFail({ id: input.memberId });
    const reason = serverTranslator(member.preferredLanguage)("notifications.fineReason", { days: input.daysLate });
    const repository = manager.getRepository(Fine);
    const fine = await repository.save(
      repository.create({
        loanId: input.loanId,
        memberId: input.memberId,
        amount: input.amount,
        reason,
        status: FineStatus.UNPAID,
      }),
    );
    await notify(manager, afterCommit, {
      userId: input.memberId,
      type: "FINE_CREATED",
      params: { title: input.bookTitle, amount: input.amount, days: input.daysLate },
      link: "/my/fines",
    });
    return toFineDto({
      ...fine,
      member: { id: member.id, fullName: member.fullName },
      loan: { book: { id: input.bookId, title: input.bookTitle } },
    });
  }

  /** GET /api/fines (staff): status / member filters and a search over member, book title or loan number. */
  async list(params: ListFinesParams): Promise<PaginatedResponse<FineDto>> {
    const qb = fineQuery(await executor()).where("1 = 1");
    if (params.status) qb.andWhere("f.status = :status", { status: params.status });
    if (params.memberId) qb.andWhere("f.memberId = :memberId", { memberId: params.memberId });
    if (params.search) {
      const clauses = ["m.fullName ILIKE :term", "b.title ILIKE :term"];
      if (ID_TERM.test(params.search)) {
        clauses.push("f.loanId = :loanTerm");
        qb.setParameter("loanTerm", Number(params.search));
      }
      qb.andWhere(`(${clauses.join(" OR ")})`, { term: containsPattern(params.search) });
    }
    return this.page(qb, params, params.sortBy ?? "createdAt", params.sortOrder ?? "DESC");
  }

  /** GET /api/members/:id/fines (staff, member checked by the route). */
  async listForMember(memberId: number, params: MyFinesParams): Promise<PaginatedResponse<FineDto>> {
    const qb = fineQuery(await executor()).where("f.memberId = :memberId", { memberId });
    if (params.status) qb.andWhere("f.status = :status", { status: params.status });
    return this.page(qb, params, "createdAt", params.sortOrder ?? "DESC");
  }

  /** GET /api/me/fines: the page plus the total of ALL the member's unpaid fines (not just this page). */
  async listMine(memberId: number, params: MyFinesParams): Promise<MyFinesResponse> {
    const page = await this.listForMember(memberId, params);
    return { ...page, unpaidTotal: await this.unpaidTotal(await executor(), memberId) };
  }

  /** Exact decimal sum of the member's UNPAID fines as a money string ("0.00" when none). */
  async unpaidTotal(manager: EntityManager, memberId: number): Promise<string> {
    const rows: { total: string }[] = await manager.query(
      `SELECT COALESCE(SUM(amount), 0)::numeric(10,2)::text AS total FROM fines WHERE member_id = $1 AND status = 'UNPAID'`,
      [memberId],
    );
    return rows[0]?.total ?? "0.00";
  }

  /** Dashboard: what every member still owes (UNPAID fines) and how many fines make it up. */
  async unpaidSummary(): Promise<{ total: string; count: number }> {
    const manager = await executor();
    const rows: { total: string; count: string }[] = await manager.query(
      `SELECT COALESCE(SUM(amount), 0)::numeric(10,2)::text AS total, COUNT(*)::text AS count FROM fines WHERE status = 'UNPAID'`,
    );
    return { total: rows[0]?.total ?? "0.00", count: Number(rows[0]?.count ?? 0) };
  }

  /** FR-33/34: staff collect the full amount in cash. UNPAID only; the fine row is locked. */
  async pay(id: number, staffId: number): Promise<FineDto> {
    return withTransaction(async ({ manager }) => {
      await this.lockUnpaid(manager, id);
      await manager
        .getRepository(Fine)
        .update({ id }, { status: FineStatus.PAID, paidAt: new Date(), collectedById: staffId });
      return this.loadDto(manager, id);
    });
  }

  /** FR-35: Admin waives an UNPAID fine with a reason; audited in the same transaction. */
  async waive(id: number, adminId: number, reason: string): Promise<FineDto> {
    return withTransaction(async ({ manager }) => {
      const fine = await this.lockUnpaid(manager, id);
      await manager
        .getRepository(Fine)
        .update({ id }, { status: FineStatus.WAIVED, waivedAt: new Date(), waivedById: adminId, waiverReason: reason });
      await auditLogService.record(manager, {
        action: AuditAction.FINE_WAIVED,
        actorId: adminId,
        entityType: "fine",
        entityId: id,
        details: { reason, amount: fine.amount },
      });
      return this.loadDto(manager, id);
    });
  }

  // --- internals -----------------------------------------------------------------------------

  /** Locks the fine row; 404 when missing, 409 FINE_NOT_UNPAID unless it is still UNPAID. */
  private async lockUnpaid(manager: EntityManager, id: number): Promise<Fine> {
    const fine = await manager
      .getRepository(Fine)
      .createQueryBuilder("f")
      .setLock("pessimistic_write")
      .where("f.id = :id", { id })
      .getOne();
    if (!fine) throw new NotFoundError("FINE_NOT_FOUND");
    if (fine.status !== FineStatus.UNPAID) throw new ConflictError("FINE_NOT_UNPAID");
    return fine;
  }

  private async loadDto(manager: EntityManager, id: number): Promise<FineDto> {
    return toFineDto(await fineQuery(manager).where("f.id = :id", { id }).getOneOrFail());
  }

  private async page(
    qb: SelectQueryBuilder<Fine>,
    params: { page: number; limit: number },
    sortBy: SortColumn,
    order: "ASC" | "DESC",
  ): Promise<PaginatedResponse<FineDto>> {
    const total = await qb.getCount();
    const fines = await qb
      .orderBy(`f.${sortBy}`, order, sortBy === "paidAt" ? "NULLS LAST" : undefined)
      .addOrderBy("f.id", order)
      .offset((params.page - 1) * params.limit)
      .limit(params.limit)
      .getMany();
    return toPage(fines.map(toFineDto), total, params.page, params.limit);
  }
}

export const finesService = new FinesService();
