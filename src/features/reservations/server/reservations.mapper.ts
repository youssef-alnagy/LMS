import "server-only";
import type { EntityManager, SelectQueryBuilder } from "typeorm";
import { ReservationStatus } from "@/enums";
import type { ReservationDto } from "../reservations.types";
import { Reservation } from "./reservation.entity";

/** Base query: reservations joined to book and member, selecting only the columns the DTO shows. */
export function reservationQuery(manager: EntityManager): SelectQueryBuilder<Reservation> {
  return manager
    .getRepository(Reservation)
    .createQueryBuilder("r")
    .innerJoin("r.book", "b")
    .innerJoin("r.member", "m")
    .addSelect(["b.id", "b.title", "b.isbn", "m.id", "m.fullName"]);
}

/**
 * FIFO position (1-based) among PENDING reservations of the same book, ordered by
 * (reservedAt, id) (FR-28). One query for all ids; non-PENDING reservations get no entry.
 */
export async function loadQueuePositions(manager: EntityManager, ids: number[]): Promise<Map<number, number>> {
  const positions = new Map<number, number>();
  if (ids.length === 0) return positions;
  const rows: { id: number; position: string }[] = await manager.query(
    `SELECT r.id,
            1 + (SELECT count(*) FROM reservations q
                  WHERE q.book_id = r.book_id AND q.status = 'PENDING'
                    AND (q.reserved_at, q.id) < (r.reserved_at, r.id)) AS position
       FROM reservations r
      WHERE r.id = ANY($1::int[]) AND r.status = 'PENDING'`,
    [ids],
  );
  for (const row of rows) positions.set(row.id, Number(row.position));
  return positions;
}

export function toReservationDto(reservation: Reservation, queuePosition: number | null): ReservationDto {
  return {
    id: reservation.id,
    book: { id: reservation.book.id, title: reservation.book.title, isbn: reservation.book.isbn },
    member: { id: reservation.member.id, fullName: reservation.member.fullName },
    reservedAt: reservation.reservedAt.toISOString(),
    expiresAt: reservation.expiresAt?.toISOString() ?? null,
    status: reservation.status,
    queuePosition: reservation.status === ReservationStatus.PENDING ? queuePosition : null,
  };
}

/** Loads reservations by id (with refs and queue positions) preserving the input order. */
export async function loadReservationDtos(manager: EntityManager, ids: number[]): Promise<ReservationDto[]> {
  if (ids.length === 0) return [];
  const rows = await reservationQuery(manager).where("r.id IN (:...ids)", { ids }).getMany();
  return dtosFor(manager, rows, ids);
}

export async function dtosFor(manager: EntityManager, rows: Reservation[], order?: number[]): Promise<ReservationDto[]> {
  const positions = await loadQueuePositions(manager, rows.map((r) => r.id));
  const dtos = new Map(rows.map((r) => [r.id, toReservationDto(r, positions.get(r.id) ?? null)]));
  const ids = order ?? rows.map((r) => r.id);
  return ids.flatMap((id) => {
    const dto = dtos.get(id);
    return dto ? [dto] : [];
  });
}
