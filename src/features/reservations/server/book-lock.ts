import "server-only";
import type { EntityManager } from "typeorm";
import { Book } from "@/features/books/server/book.entity";
import { NotFoundError } from "@/lib/http/errors";

/**
 * `SELECT … FOR UPDATE` on the books row (DATABASE_DESIGN §4.4). The book row is the mutex for
 * everything that touches one book's copies: issue, return, renew, reserve, cancel, promote,
 * copy edits. Lock order is always books → (loans, reservations, fines, users rows).
 */
export async function lockBookRow(manager: EntityManager, id: number): Promise<Book> {
  const book = await manager
    .getRepository(Book)
    .createQueryBuilder("b")
    .setLock("pessimistic_write")
    .where("b.id = :id", { id })
    .getOne();
  if (!book) throw new NotFoundError("BOOK_NOT_FOUND");
  return book;
}
