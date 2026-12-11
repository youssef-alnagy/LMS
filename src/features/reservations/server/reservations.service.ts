import "server-only";
import type { EntityManager } from "typeorm";
import { LoanStatus, ReservationStatus, UserRole, UserStatus, FineStatus } from "@/enums";
import { Book } from "@/features/books/server/book.entity";
import { Fine } from "@/features/fines/server/fine.entity";
import { Loan } from "@/features/loans/server/loan.entity";
import { notify } from "@/features/notifications/server/notifications.service";
import { policiesService } from "@/features/policies/server/policies.service";
import { User } from "@/features/users/server/user.entity";
import { toPage } from "@/lib/database/base.service";
import { getDataSource } from "@/lib/database/database";
import { isUniqueViolation } from "@/lib/database/search";
import { withTransaction } from "@/lib/database/transaction";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "@/lib/http/errors";
import type { PaginatedResponse } from "@/types/api";
import type {
  CreateReservationBody,
  ListReservationsParams,
  MyReservationsParams,
} from "../reservations.schemas";
import type { ReservationDto } from "../reservations.types";
import { lockBookRow } from "./book-lock";
import { Reservation } from "./reservation.entity";
import { dtosFor, loadReservationDtos, reservationQuery } from "./reservations.mapper";

type AfterCommit = (task: () => Promise<void> | void) => void;
const HOLD_LINK = "/my/reservations";
const OPEN_STATUSES: ReservationStatus[] = [ReservationStatus.PENDING, ReservationStatus.READY];
const HOUR_MS = 60 * 60 * 1000;

async function executor(manager?: EntityManager): Promise<EntityManager> {
  return manager ?? (await getDataSource()).manager;
}

export interface ReservationActor {
  id: number;
  role: UserRole;
}

class ReservationsService {
  /**
   * D-13, FR-28/29, D-32. Hands `count` freed copies of a book to the queue: each goes to the
   * first PENDING reservation (reservedAt, id) of an ACTIVE member, which becomes READY with a hold
   * expiry and a notification; copies nobody is waiting for become available.
   *
   * Precondition: the caller holds the book row lock and the copies are NOT yet counted in
   * `available_copies` (a returned loan, a cancelled/expired hold, newly added copies).
   * Returns the reservations that became READY.
   */
  async releaseCopies(
    manager: EntityManager,
    afterCommit: AfterCommit,
    bookId: number,
    count: number,
  ): Promise<Reservation[]> {
    if (count <= 0) return [];
    const waiting: { id: number }[] = await manager.query(
      `SELECT r.id FROM reservations r
        WHERE r.book_id = $1 AND r.status = 'PENDING'
          AND EXISTS (SELECT 1 FROM users u WHERE u.id = r.member_id AND u.status = 'ACTIVE')
        ORDER BY r.reserved_at ASC, r.id ASC
        LIMIT $2`,
      [bookId, count],
    );

    const promoted: Reservation[] = [];
    if (waiting.length > 0) {
      const policy = await policiesService.get(manager);
      const book = await manager.getRepository(Book).findOneOrFail({ where: { id: bookId }, select: { id: true, title: true } });
      const repository = manager.getRepository(Reservation);
      const expiresAt = new Date(Date.now() + policy.reservationHoldDays * 24 * HOUR_MS);
      for (const { id } of waiting) {
        await repository.update({ id }, { status: ReservationStatus.READY, expiresAt });
        const reservation = await repository.findOneByOrFail({ id });
        await notify(manager, afterCommit, {
          userId: reservation.memberId,
          type: "RESERVATION_READY",
          params: { title: book.title, expiresAt },
          link: HOLD_LINK,
        });
        promoted.push(reservation);
      }
    }
    const remaining = count - promoted.length;
    if (remaining > 0) {
      await manager
        .getRepository(Book)
        .createQueryBuilder()
        .update()
        .set({ availableCopies: () => `available_copies + ${remaining}` })
        .where("id = :bookId", { bookId })
        .execute();
    }
    return promoted;
  }

  /** UC-04 / FR-27, S-18. A Member reserves for themself; staff reserve on behalf of `memberId`. */
  async create(actor: ReservationActor, body: CreateReservationBody): Promise<ReservationDto> {
    const memberId = this.resolveTargetMember(actor, body.memberId);
    return withTransaction(async ({ manager }) => {
      const member = await manager.getRepository(User).findOneBy({ id: memberId, role: UserRole.MEMBER });
      if (!member) throw new NotFoundError("MEMBER_NOT_FOUND");
      const book = await lockBookRow(manager, body.bookId);

      if (member.status !== UserStatus.ACTIVE) throw new ConflictError("MEMBER_NOT_ACTIVE");
      if (book.archivedAt !== null) throw new ConflictError("BOOK_ARCHIVED");
      const unpaid = await manager.getRepository(Fine).existsBy({ memberId, status: FineStatus.UNPAID });
      if (unpaid) {
        const total = await this.unpaidTotal(manager, memberId);
        throw new ConflictError("MEMBER_HAS_UNPAID_FINES", { unpaidTotal: total });
      }
      const onLoan = await manager
        .getRepository(Loan)
        .createQueryBuilder("l")
        .where("l.bookId = :bookId AND l.memberId = :memberId AND l.status IN (:...statuses)", {
          bookId: book.id,
          memberId,
          statuses: [LoanStatus.ACTIVE, LoanStatus.OVERDUE],
        })
        .getExists();
      if (onLoan) throw new ConflictError("ALREADY_ON_LOAN");
      const open = await manager
        .getRepository(Reservation)
        .existsBy([
          { bookId: book.id, memberId, status: ReservationStatus.PENDING },
          { bookId: book.id, memberId, status: ReservationStatus.READY },
        ]);
      if (open) throw new ConflictError("ALREADY_RESERVED");
      if (book.availableCopies > 0) throw new ConflictError("BOOK_AVAILABLE");

      const repository = manager.getRepository(Reservation);
      let saved: Reservation;
      try {
        saved = await repository.save(
          repository.create({
            bookId: book.id,
            memberId,
            status: ReservationStatus.PENDING,
            reservedAt: new Date(),
            expiresAt: null,
            loanId: null,
          }),
        );
      } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictError("ALREADY_RESERVED");
        throw error;
      }
      const [dto] = await loadReservationDtos(manager, [saved.id]);
      return dto as ReservationDto;
    });
  }

  /**
   * FR-31: only the owning Member cancels. A foreign or missing reservation is 404. Cancelling a
   * READY hold passes the held copy on to the next ACTIVE queued member, or frees it.
   */
  async cancel(id: number, actor: ReservationActor): Promise<ReservationDto> {
    const preview = await (await executor()).getRepository(Reservation).findOneBy({ id });
    if (!preview || preview.memberId !== actor.id) throw new NotFoundError("RESERVATION_NOT_FOUND");

    return withTransaction(async ({ manager, afterCommit }) => {
      await lockBookRow(manager, preview.bookId);
      const repository = manager.getRepository(Reservation);
      const reservation = await repository.findOneBy({ id });
      if (!reservation) throw new NotFoundError("RESERVATION_NOT_FOUND");
      if (!OPEN_STATUSES.includes(reservation.status)) throw new ConflictError("RESERVATION_NOT_CANCELLABLE");
      const wasReady = reservation.status === ReservationStatus.READY;
      await repository.update({ id }, { status: ReservationStatus.CANCELLED });
      if (wasReady) await this.releaseCopies(manager, afterCommit, reservation.bookId, 1);
      const [dto] = await loadReservationDtos(manager, [id]);
      return dto as ReservationDto;
    });
  }

  /**
   * D-32: cancels every PENDING/READY reservation of a member (suspension/deactivation), passing
   * each held copy on. Runs inside the caller's transaction with the user row already locked;
   * books are locked in ascending id order and each reservation is re-read after its book lock.
   */
  async cancelOpenForMember(memberId: number, manager: EntityManager, afterCommit: AfterCommit): Promise<void> {
    const repository = manager.getRepository(Reservation);
    const open = await repository
      .createQueryBuilder("r")
      .select(["r.id", "r.bookId"])
      .where("r.memberId = :memberId AND r.status IN (:...statuses)", { memberId, statuses: OPEN_STATUSES })
      .orderBy("r.bookId", "ASC")
      .addOrderBy("r.id", "ASC")
      .getMany();
    for (const { id, bookId } of open) {
      await lockBookRow(manager, bookId);
      const current = await repository.findOneBy({ id });
      if (!current || !OPEN_STATUSES.includes(current.status)) continue;
      const wasReady = current.status === ReservationStatus.READY;
      await repository.update({ id }, { status: ReservationStatus.CANCELLED });
      if (wasReady) await this.releaseCopies(manager, afterCommit, bookId, 1);
    }
  }

  /** Members waiting for the book (PENDING reservations): `queueLength` and the archive guard. */
  async countPending(bookId: number, manager?: EntityManager): Promise<number> {
    return (await executor(manager)).getRepository(Reservation).countBy({ bookId, status: ReservationStatus.PENDING });
  }

  /** GET /api/reservations (staff desk view). */
  async list(params: ListReservationsParams): Promise<PaginatedResponse<ReservationDto>> {
    return this.page(params, { status: params.status, bookId: params.bookId, memberId: params.memberId });
  }

  /** GET /api/me/reservations and GET /api/members/:id/reservations. */
  async listForMember(memberId: number, params: MyReservationsParams): Promise<PaginatedResponse<ReservationDto>> {
    return this.page(params, { status: params.status, memberId });
  }

  /** The member's READY holds (UC-10 step 2). */
  async readyForMember(memberId: number): Promise<ReservationDto[]> {
    const manager = await executor();
    const rows = await reservationQuery(manager)
      .where("r.memberId = :memberId AND r.status = :status", { memberId, status: ReservationStatus.READY })
      .orderBy("r.expiresAt", "ASC")
      .addOrderBy("r.id", "ASC")
      .getMany();
    return dtosFor(manager, rows);
  }

  /** PENDING / READY counts for one member (member profile summary). */
  async countsForMember(memberId: number): Promise<{ pendingReservations: number; readyReservations: number }> {
    const rows: { status: string; count: string }[] = await (await executor()).query(
      `SELECT status, count(*) AS count FROM reservations
        WHERE member_id = $1 AND status IN ('PENDING','READY') GROUP BY status`,
      [memberId],
    );
    const count = (status: string) => Number(rows.find((r) => r.status === status)?.count ?? 0);
    return { pendingReservations: count("PENDING"), readyReservations: count("READY") };
  }

  /** Dashboard: how many holds are waiting for pickup at the desk (READY). */
  async countReady(): Promise<number> {
    return (await executor()).getRepository(Reservation).countBy({ status: ReservationStatus.READY });
  }

  /** Dashboard: the `limit` READY holds waiting at the desk, the ones expiring first on top. */
  async readySummary(limit: number): Promise<ReservationDto[]> {
    const manager = await executor();
    const rows = await reservationQuery(manager)
      .where("r.status = :status", { status: ReservationStatus.READY })
      .orderBy("r.expiresAt", "ASC", "NULLS LAST")
      .addOrderBy("r.id", "ASC")
      .limit(limit)
      .getMany();
    return dtosFor(manager, rows);
  }

  /** Dashboard: a member's open reservations (READY first, by hold expiry, then the waiting ones oldest first). */
  async openForMember(memberId: number): Promise<ReservationDto[]> {
    const manager = await executor();
    const rows = await reservationQuery(manager)
      .where("r.memberId = :memberId AND r.status IN (:...open)", {
        memberId,
        open: [ReservationStatus.READY, ReservationStatus.PENDING],
      })
      .orderBy("(CASE WHEN r.status = 'READY' THEN 0 ELSE 1 END)", "ASC")
      .addOrderBy("r.expiresAt", "ASC", "NULLS LAST")
      .addOrderBy("r.reservedAt", "ASC")
      .addOrderBy("r.id", "ASC")
      .getMany();
    return dtosFor(manager, rows);
  }

  // --- internals -----------------------------------------------------------------------------

  private resolveTargetMember(actor: ReservationActor, requested: number | undefined): number {
    if (actor.role === UserRole.MEMBER) {
      // A member may only reserve for themself; a foreign memberId is refused, not ignored.
      if (requested !== undefined && requested !== actor.id) throw new ForbiddenError();
      return actor.id;
    }
    if (requested === undefined) throw new AppError(400, "MEMBER_ID_REQUIRED");
    return requested;
  }

  private async unpaidTotal(manager: EntityManager, memberId: number): Promise<string> {
    const rows: { total: string }[] = await manager.query(
      `SELECT COALESCE(SUM(amount), 0)::numeric(10,2)::text AS total FROM fines WHERE member_id = $1 AND status = 'UNPAID'`,
      [memberId],
    );
    return rows[0]?.total ?? "0.00";
  }

  private async page(
    params: { page: number; limit: number; search?: string | undefined; sortOrder?: "ASC" | "DESC" | undefined },
    filters: { status?: ReservationStatus | undefined; bookId?: number | undefined; memberId?: number | undefined },
  ): Promise<PaginatedResponse<ReservationDto>> {
    const manager = await executor();
    const qb = reservationQuery(manager).where("1 = 1");
    if (filters.status) qb.andWhere("r.status = :status", { status: filters.status });
    if (filters.bookId) qb.andWhere("r.bookId = :bookId", { bookId: filters.bookId });
    if (filters.memberId) qb.andWhere("r.memberId = :memberId", { memberId: filters.memberId });
    if (params.search) {
      qb.andWhere("(b.title ILIKE :term OR b.isbn ILIKE :term OR m.fullName ILIKE :term)", {
        term: `%${params.search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`,
      });
    }
    const total = await qb.getCount();
    const order = params.sortOrder ?? "DESC";
    const rows = await qb
      .orderBy("r.reservedAt", order)
      .addOrderBy("r.id", order)
      .offset((params.page - 1) * params.limit)
      .limit(params.limit)
      .getMany();
    return toPage(await dtosFor(manager, rows), total, params.page, params.limit);
  }
}

export const reservationsService = new ReservationsService();
