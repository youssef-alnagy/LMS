import "server-only";
import { ReservationStatus } from "@/enums";
import { getDataSource } from "@/lib/database/database";
import { withTransaction } from "@/lib/database/transaction";
import { lockBookRow } from "./book-lock";
import { Reservation } from "./reservation.entity";
import { reservationsService } from "./reservations.service";

const BATCH_SIZE = 100;

/**
 * FR-30: READY holds past `expires_at` become EXPIRED and the held copy is passed to the next
 * ACTIVE queued member (READY + notification) or made available, via `releaseCopies` under the
 * book row lock (D-13, D-32, D-40). Each hold is its own transaction: lock the book, re-read the
 * reservation (a staff action may have changed it meanwhile), then expire and release. Idempotent:
 * an expired hold is no longer READY. Returns the number of holds expired.
 */
export async function expireReservationHolds(): Promise<number> {
  const dataSource = await getDataSource();
  const now = new Date();
  let expired = 0;
  let lastId = 0;
  for (;;) {
    const candidates = await dataSource
      .getRepository(Reservation)
      .createQueryBuilder("r")
      .select(["r.id", "r.bookId"])
      .where("r.status = :status AND r.expiresAt < :now AND r.id > :lastId", {
        status: ReservationStatus.READY,
        now,
        lastId,
      })
      .orderBy("r.id", "ASC")
      .limit(BATCH_SIZE)
      .getMany();

    for (const { id, bookId } of candidates) {
      const done = await withTransaction(async ({ manager, afterCommit }) => {
        await lockBookRow(manager, bookId);
        const repository = manager.getRepository(Reservation);
        const current = await repository.findOneBy({ id });
        if (!current || current.status !== ReservationStatus.READY || !current.expiresAt || current.expiresAt >= now) {
          return false;
        }
        await repository.update({ id }, { status: ReservationStatus.EXPIRED });
        await reservationsService.releaseCopies(manager, afterCommit, bookId, 1);
        return true;
      });
      if (done) expired += 1;
    }
    const last = candidates.at(-1);
    if (!last || candidates.length < BATCH_SIZE) break;
    lastId = last.id;
  }
  return expired;
}
