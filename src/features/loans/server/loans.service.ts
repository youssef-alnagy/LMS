import "server-only";
import { In, type EntityManager } from "typeorm";
import { AuditAction, FineStatus, LoanStatus, ReservationStatus, UserRole, UserStatus } from "@/enums";
import { normalizeIsbn } from "@/features/books/isbn";
import { Book } from "@/features/books/server/book.entity";
import { auditLogService } from "@/features/audit-log/server/audit-log.service";
import { fineAmount, isChargeable } from "@/features/fines/fine.rules";
import { Fine } from "@/features/fines/server/fine.entity";
import { finesService } from "@/features/fines/server/fines.service";
import { notify } from "@/features/notifications/server/notifications.service";
import { policiesService } from "@/features/policies/server/policies.service";
import { lockBookRow } from "@/features/reservations/server/book-lock";
import { Reservation } from "@/features/reservations/server/reservation.entity";
import { reservationsService } from "@/features/reservations/server/reservations.service";
import { loadReservationDtos } from "@/features/reservations/server/reservations.mapper";
import { User } from "@/features/users/server/user.entity";
import { libraryToday } from "@/lib/clock";
import { toPage } from "@/lib/database/base.service";
import { getDataSource } from "@/lib/database/database";
import { containsPattern } from "@/lib/database/search";
import { withTransaction } from "@/lib/database/transaction";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import { formatMoney, sumMoney } from "@/lib/money";
import type { PaginatedResponse } from "@/types/api";
import { checkIssue, checkRenew, dueDateFor, overdueDays, renewedDueDate } from "../loan.rules";
import type { IssueLoanBody, ListLoansParams, MemberLoansParams } from "../loans.schemas";
import type { LoanDto, ReturnResult } from "../loans.types";
import { Loan } from "./loan.entity";
import { loanQuery, toLoanDto } from "./loans.mapper";

type SortColumn = "issueDate" | "dueDate" | "id";
const OPEN_STATUSES = [LoanStatus.ACTIVE, LoanStatus.OVERDUE];
/** One notion of "overdue" for the loans list filter and the dashboard (params: overdue, active, today). */
const OVERDUE_CRITERION = "(l.status = :overdue OR (l.status = :active AND l.dueDate < :today))";
/** First key of the per-member advisory lock taken by `issue`. */
const MEMBER_LOCK_NAMESPACE = 7001;
const LOAN_LINK = "/my/loans";
/** Digits-only terms up to 9 chars fit an int4 id (loan numbers). */
const ID_TERM = /^\d{1,9}$/;

export interface LoanActor {
  id: number;
  role: UserRole;
}

async function executor(manager?: EntityManager): Promise<EntityManager> {
  return manager ?? (await getDataSource()).manager;
}

class LoansService {
  /** UC-10 / API_DESIGN §7 issue rules, in order, in one transaction with the book row locked. */
  async issue(staffId: number, body: IssueLoanBody): Promise<LoanDto> {
    return withTransaction(async ({ manager, afterCommit }) => {
      const member = await manager.getRepository(User).findOneBy({ id: body.memberId, role: UserRole.MEMBER });
      if (!member) throw new NotFoundError("MEMBER_NOT_FOUND");

      const books = manager.getRepository(Book);
      const found = await books.findOne({
        where: "bookId" in body ? { id: body.bookId } : { isbn: normalizeIsbn(body.isbn) },
        select: { id: true },
      });
      if (!found) throw new NotFoundError("BOOK_NOT_FOUND");
      const book = await lockBookRow(manager, found.id);

      // Serialise concurrent issues to the same member (different books) so the loan limit cannot be
      // overshot. An advisory lock, not a users-row lock: books → users would invert the order used
      // by member suspension (users → books). Held until the transaction ends.
      await manager.query("SELECT pg_advisory_xact_lock($1, $2)", [MEMBER_LOCK_NAMESPACE, member.id]);

      const policy = await policiesService.get(manager);
      const openLoans = await manager
        .getRepository(Loan)
        .countBy({ memberId: member.id, status: In(OPEN_STATUSES) });
      const unpaidTotal = await this.unpaidTotal(manager, member.id);
      const hold = await manager
        .getRepository(Reservation)
        .findOneBy({ bookId: book.id, memberId: member.id, status: ReservationStatus.READY });

      const refusal = checkIssue({
        memberActive: member.status === UserStatus.ACTIVE,
        openLoans,
        hasUnpaidFines: unpaidTotal !== null,
        bookArchived: book.archivedAt !== null,
        availableCopies: book.availableCopies,
        memberHasReadyHold: hold !== null,
        maxActiveLoans: policy.maxActiveLoans,
      });
      if (refusal === "LOAN_LIMIT_REACHED") throw new ConflictError(refusal, { max: policy.maxActiveLoans });
      if (refusal === "MEMBER_HAS_UNPAID_FINES") throw new ConflictError(refusal, { unpaidTotal: unpaidTotal ?? "0.00" });
      if (refusal === "NO_COPY_AVAILABLE") {
        throw new ConflictError(refusal, { canReserve: await this.canReserve(manager, book.id, member.id) });
      }
      if (refusal) throw new ConflictError(refusal);

      const today = libraryToday();
      const loans = manager.getRepository(Loan);
      const loan = await loans.save(
        loans.create({
          bookId: book.id,
          memberId: member.id,
          issuedById: staffId,
          issueDate: today,
          dueDate: dueDateFor(today, policy.loanPeriodDays),
          returnDate: null,
          renewalCount: 0,
          status: LoanStatus.ACTIVE,
          dueReminderSentAt: null,
          overdueNotifiedAt: null,
        }),
      );

      if (hold) {
        // The held copy is already out of `available_copies`: consume the hold, do not decrement again.
        await manager
          .getRepository(Reservation)
          .update({ id: hold.id }, { status: ReservationStatus.FULFILLED, loanId: loan.id });
      } else {
        await manager
          .getRepository(Book)
          .createQueryBuilder()
          .update()
          .set({ availableCopies: () => "available_copies - 1" })
          .where("id = :id", { id: book.id })
          .execute();
      }

      await auditLogService.record(manager, {
        action: AuditAction.LOAN_ISSUED,
        actorId: staffId,
        entityType: "loan",
        entityId: loan.id,
        details: { memberId: member.id, bookId: book.id, dueDate: loan.dueDate, fromReservation: hold?.id ?? null },
      });
      await notify(manager, afterCommit, {
        userId: member.id,
        type: "LOAN_ISSUED",
        params: { title: book.title, dueDate: loan.dueDate },
        link: LOAN_LINK,
      });
      return this.loadDto(manager, loan.id, today);
    });
  }

  /** UC-11 / API_DESIGN §7 return rules. */
  async returnLoan(id: number, staffId: number): Promise<ReturnResult> {
    const bookId = await this.bookIdOf(id);
    return withTransaction(async ({ manager, afterCommit }) => {
      const book = await lockBookRow(manager, bookId);
      const loans = manager.getRepository(Loan);
      const loan = await loans.findOneBy({ id });
      if (!loan) throw new NotFoundError("LOAN_NOT_FOUND");
      if (loan.status === LoanStatus.RETURNED) throw new ConflictError("LOAN_NOT_ACTIVE");

      const today = libraryToday();
      const policy = await policiesService.get(manager);
      await loans.update({ id }, { status: LoanStatus.RETURNED, returnDate: today });

      const daysLate = overdueDays(loan.dueDate, today);
      const amount = fineAmount(daysLate, policy.dailyFineRate, policy.fineCap);
      const fine = isChargeable(amount)
        ? await finesService.createForReturn(manager, afterCommit, {
            loanId: id,
            memberId: loan.memberId,
            bookId: book.id,
            bookTitle: book.title,
            amount,
            daysLate,
          })
        : null;

      const [held] = await reservationsService.releaseCopies(manager, afterCommit, book.id, 1);
      await auditLogService.record(manager, {
        action: AuditAction.LOAN_RETURNED,
        actorId: staffId,
        entityType: "loan",
        entityId: id,
        details: { memberId: loan.memberId, bookId: book.id, daysLate, fine: fine?.amount ?? null },
      });

      const [heldDto] = held ? await loadReservationDtos(manager, [held.id]) : [null];
      return { loan: await this.loadDto(manager, id, today), fine, heldForReservation: heldDto ?? null };
    });
  }

  /** FR-25, BR-03/04, D-25. Staff, or the owning Member (another member's loan is 404). */
  async renew(id: number, actor: LoanActor): Promise<LoanDto> {
    const preview = await (await executor()).getRepository(Loan).findOneBy({ id });
    if (!preview || (actor.role === UserRole.MEMBER && preview.memberId !== actor.id)) {
      throw new NotFoundError("LOAN_NOT_FOUND");
    }
    return withTransaction(async ({ manager }) => {
      await lockBookRow(manager, preview.bookId);
      const loans = manager.getRepository(Loan);
      const loan = await loans.findOneBy({ id });
      if (!loan) throw new NotFoundError("LOAN_NOT_FOUND");

      const today = libraryToday();
      const policy = await policiesService.get(manager);
      const member = await manager.getRepository(User).findOneByOrFail({ id: loan.memberId });
      const reservedByOther = await manager
        .getRepository(Reservation)
        .createQueryBuilder("r")
        .where("r.bookId = :bookId AND r.memberId <> :memberId AND r.status IN (:...statuses)", {
          bookId: loan.bookId,
          memberId: loan.memberId,
          statuses: [ReservationStatus.PENDING, ReservationStatus.READY],
        })
        .getExists();

      const refusal = checkRenew({
        status: loan.status,
        dueDate: loan.dueDate,
        renewalCount: loan.renewalCount,
        maxRenewals: policy.maxRenewals,
        today,
        reservedByOther,
        memberActive: member.status === UserStatus.ACTIVE,
      });
      if (refusal === "RENEWAL_LIMIT_REACHED") throw new ConflictError(refusal, { max: policy.maxRenewals });
      if (refusal) throw new ConflictError(refusal);

      await loans.update(
        { id },
        {
          dueDate: renewedDueDate(loan.dueDate, policy.loanPeriodDays),
          renewalCount: loan.renewalCount + 1,
          dueReminderSentAt: null,
        },
      );
      return this.loadDto(manager, id, today);
    });
  }

  /** GET /api/loans/:id — Staff, or the owning Member (404 for someone else's loan). */
  async getById(id: number, viewer: LoanActor): Promise<LoanDto> {
    const manager = await executor();
    const qb = loanQuery(manager).where("l.id = :id", { id });
    if (viewer.role === UserRole.MEMBER) qb.andWhere("l.memberId = :memberId", { memberId: viewer.id });
    const loan = await qb.getOne();
    if (!loan) throw new NotFoundError("LOAN_NOT_FOUND");
    return toLoanDto(loan, libraryToday());
  }

  /** GET /api/loans (staff): filters + search over title, ISBN, member name or loan number. */
  async list(params: ListLoansParams): Promise<PaginatedResponse<LoanDto>> {
    const manager = await executor();
    const qb = loanQuery(manager).where("1 = 1");
    const today = libraryToday();
    if (params.status === LoanStatus.OVERDUE) {
      // Same notion as the dashboard count: past due in the library timezone and not returned,
      // even if the nightly job has not flipped the stored status yet.
      qb.andWhere(OVERDUE_CRITERION, { overdue: LoanStatus.OVERDUE, active: LoanStatus.ACTIVE, today });
    } else if (params.status === LoanStatus.ACTIVE) {
      qb.andWhere("l.status = :active AND l.dueDate >= :today", { active: LoanStatus.ACTIVE, today });
    } else if (params.status) {
      qb.andWhere("l.status = :status", { status: params.status });
    }
    if (params.memberId) qb.andWhere("l.memberId = :memberId", { memberId: params.memberId });
    if (params.bookId) qb.andWhere("l.bookId = :bookId", { bookId: params.bookId });
    if (params.dueBefore) qb.andWhere("l.dueDate < :dueBefore", { dueBefore: params.dueBefore });
    this.applySearch(qb, params.search);
    return this.page(qb, params, (params.sortBy ?? "id") satisfies SortColumn, params.sortOrder ?? "DESC");
  }

  /** GET /api/me/loans and GET /api/members/:id/loans. */
  async listForMember(memberId: number, params: MemberLoansParams): Promise<PaginatedResponse<LoanDto>> {
    const manager = await executor();
    const qb = loanQuery(manager).where("l.memberId = :memberId", { memberId });
    if (params.scope === "current") {
      qb.andWhere("l.status IN (:...open)", { open: OPEN_STATUSES });
    } else {
      qb.andWhere("l.status = :returned", { returned: LoanStatus.RETURNED });
    }
    this.applySearch(qb, params.search);
    return this.page(qb, params, params.scope === "current" ? "dueDate" : "id", params.sortOrder ?? (params.scope === "current" ? "ASC" : "DESC"));
  }

  /**
   * UC-11 step 1. A digits-only term (≤ 9 chars) that is the number of an ACTIVE/OVERDUE loan
   * returns that loan; otherwise the term is an ISBN and every open loan of that book is returned.
   */
  async activeLookup(q: string): Promise<LoanDto[]> {
    const manager = await executor();
    const term = q.trim();
    const today = libraryToday();
    if (ID_TERM.test(term)) {
      const byId = await loanQuery(manager)
        .where("l.id = :id AND l.status IN (:...open)", { id: Number(term), open: OPEN_STATUSES })
        .getOne();
      if (byId) return [toLoanDto(byId, today)];
    }
    const loans = await loanQuery(manager)
      .where("b.isbn = :isbn AND l.status IN (:...open)", { isbn: normalizeIsbn(term), open: OPEN_STATUSES })
      .orderBy("l.dueDate", "ASC")
      .addOrderBy("l.id", "ASC")
      .getMany();
    if (loans.length === 0) throw new NotFoundError("NO_ACTIVE_LOAN");
    return loans.map((l) => toLoanDto(l, today));
  }

  /** Dashboard: loans issued and returned on one library calendar day (`YYYY-MM-DD`). */
  async activityOn(date: string): Promise<{ issued: number; returned: number }> {
    const repository = (await executor()).getRepository(Loan);
    const [issued, returned] = await Promise.all([
      repository.countBy({ issueDate: date }),
      repository.countBy({ returnDate: date }),
    ]);
    return { issued, returned };
  }

  /** Dashboard: every overdue open loan counted, the `limit` oldest-due ones returned (due date, then loan number). */
  async overdueSummary(today: string, limit: number): Promise<{ count: number; loans: LoanDto[] }> {
    const manager = await executor();
    const qb = loanQuery(manager).where(OVERDUE_CRITERION, {
      overdue: LoanStatus.OVERDUE,
      active: LoanStatus.ACTIVE,
      today,
    });
    const count = await qb.getCount();
    const loans = await qb.orderBy("l.dueDate", "ASC").addOrderBy("l.id", "ASC").limit(limit).getMany();
    return { count, loans: loans.map((l) => toLoanDto(l, today)) };
  }

  /** Dashboard: loans currently out (ACTIVE or OVERDUE). */
  async activeCount(): Promise<number> {
    return (await executor()).getRepository(Loan).countBy({ status: In(OPEN_STATUSES) });
  }

  /** Dashboard: all of a member's open (ACTIVE / OVERDUE) loans, soonest due first. */
  async openForMember(memberId: number): Promise<LoanDto[]> {
    const loans = await loanQuery(await executor())
      .where("l.memberId = :memberId AND l.status IN (:...open)", { memberId, open: OPEN_STATUSES })
      .orderBy("l.dueDate", "ASC")
      .addOrderBy("l.id", "ASC")
      .getMany();
    const today = libraryToday();
    return loans.map((l) => toLoanDto(l, today));
  }

  // --- internals -----------------------------------------------------------------------------

  private async loadDto(manager: EntityManager, id: number, today: string): Promise<LoanDto> {
    const loan = await loanQuery(manager).where("l.id = :id", { id }).getOneOrFail();
    return toLoanDto(loan, today);
  }

  /** Unlocked read of the loan's book id, so the book can be locked before the loan (books → loans). */
  private async bookIdOf(loanId: number): Promise<number> {
    const loan = await (await executor()).getRepository(Loan).findOne({ where: { id: loanId }, select: { id: true, bookId: true } });
    if (!loan) throw new NotFoundError("LOAN_NOT_FOUND");
    return loan.bookId;
  }

  /** Sum of the member's UNPAID fines as a money string, or null when there are none (BR-07). */
  private async unpaidTotal(manager: EntityManager, memberId: number): Promise<string | null> {
    const fines = await manager.getRepository(Fine).find({ where: { memberId, status: FineStatus.UNPAID }, select: { amount: true } });
    return fines.length === 0 ? null : formatMoney(sumMoney(fines.map((f) => f.amount)));
  }

  /** UC-10 4a: the desk may offer a reservation unless the member already holds or has the book. */
  private async canReserve(manager: EntityManager, bookId: number, memberId: number): Promise<boolean> {
    const reserved = await manager.getRepository(Reservation).existsBy({ bookId, memberId, status: In([ReservationStatus.PENDING, ReservationStatus.READY]) });
    const onLoan = await manager
      .getRepository(Loan)
      .createQueryBuilder("l")
      .where("l.bookId = :bookId AND l.memberId = :memberId AND l.status IN (:...open)", { bookId, memberId, open: OPEN_STATUSES })
      .getExists();
    return !reserved && !onLoan;
  }

  private applySearch(qb: ReturnType<typeof loanQuery>, search: string | undefined): void {
    if (!search) return;
    const clauses = ["b.title ILIKE :term", "b.isbn ILIKE :term", "m.fullName ILIKE :term"];
    if (ID_TERM.test(search)) {
      clauses.push("l.id = :idTerm");
      qb.setParameter("idTerm", Number(search));
    }
    qb.andWhere(`(${clauses.join(" OR ")})`, { term: containsPattern(search) });
  }

  private async page(
    qb: ReturnType<typeof loanQuery>,
    params: { page: number; limit: number },
    sortBy: SortColumn,
    order: "ASC" | "DESC",
  ): Promise<PaginatedResponse<LoanDto>> {
    const total = await qb.getCount();
    qb.orderBy(`l.${sortBy}`, order);
    if (sortBy !== "id") qb.addOrderBy("l.id", order);
    const loans = await qb
      .offset((params.page - 1) * params.limit)
      .limit(params.limit)
      .getMany();
    const today = libraryToday();
    return toPage(
      loans.map((l) => toLoanDto(l, today)),
      total,
      params.page,
      params.limit,
    );
  }
}

export const loansService = new LoansService();
