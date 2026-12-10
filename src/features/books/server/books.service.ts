import "server-only";
import type { EntityManager } from "typeorm";
import { STAFF_ROLES, type UserRole } from "@/enums";
import { Author } from "@/features/authors/server/author.entity";
import { Category } from "@/features/categories/server/category.entity";
import { toPage } from "@/lib/database/base.service";
import { getDataSource } from "@/lib/database/database";
import { isUniqueViolation } from "@/lib/database/search";
import { withTransaction } from "@/lib/database/transaction";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import type { PaginatedResponse } from "@/types/api";
import type { CreateBookBody, ListBooksParams, UpdateBookBody } from "../books.schemas";
import type { BookDetails, BookListItem } from "../books.types";
import { normalizeIsbn } from "../isbn";
import { Book } from "./book.entity";
import { toBookDetails, toBookListItem, type BookAuthorRef, type BookWithCategory } from "./books.mapper";
import { applyBookFilters, applyBookSort } from "./books.query";

/** The part of the session the catalogue cares about: staff may see archived books. */
type Viewer = { role: UserRole } | null;

const isStaff = (viewer: Viewer): boolean => viewer !== null && STAFF_ROLES.includes(viewer.role);

async function executor(manager?: EntityManager): Promise<EntityManager> {
  return manager ?? (await getDataSource()).manager;
}

class BooksService {
  /** FR-14…16 / UC-03. Archived books are hidden unless a staff viewer asks for them. */
  async list(params: ListBooksParams, viewer: Viewer): Promise<PaginatedResponse<BookListItem>> {
    const qb = (await executor()).getRepository(Book).createQueryBuilder("b").innerJoinAndSelect("b.category", "c");
    applyBookFilters(qb, params, params.includeArchived && isStaff(viewer));
    const total = await qb.getCount();
    applyBookSort(qb, params);
    const books = (await qb
      .offset((params.page - 1) * params.limit)
      .limit(params.limit)
      .getMany()) as BookWithCategory[];

    // One query for every author on the page (no N+1).
    const authors = await this.loadAuthors(
      books.map((b) => b.id),
    );
    return toPage(
      books.map((b) => toBookListItem(b, authors.get(b.id) ?? [])),
      total,
      params.page,
      params.limit,
    );
  }

  /** UC-03 details. An archived book is 404 for anyone but staff. */
  async getById(id: number, viewer: Viewer): Promise<BookDetails> {
    const details = await this.loadDetails({ id });
    if (details.archived && !isStaff(viewer)) throw new NotFoundError("BOOK_NOT_FOUND");
    return details;
  }

  /** Staff lookup for the issue/return desk and barcode scanners (includes archived). */
  async getByIsbn(isbn: string): Promise<BookDetails> {
    return this.loadDetails({ isbn: normalizeIsbn(isbn) });
  }

  /** FR-07. `availableCopies` starts equal to `totalCopies`. */
  async createBook(body: CreateBookBody): Promise<BookDetails> {
    return withTransaction(async ({ manager }) => {
      await this.assertIsbnFree(body.isbn, undefined, manager);
      await this.assertCategoryExists(body.categoryId, manager);
      const authorIds = [...new Set(body.authorIds)];
      await this.assertAuthorsExist(authorIds, manager);

      const books = manager.getRepository(Book);
      try {
        const saved = await books.save(
          books.create({
            title: body.title,
            isbn: body.isbn,
            publisher: body.publisher ?? null,
            publicationYear: body.publicationYear ?? null,
            language: body.language,
            description: body.description ?? null,
            categoryId: body.categoryId,
            totalCopies: body.totalCopies,
            availableCopies: body.totalCopies,
            archivedAt: null,
          }),
        );
        await this.setAuthors(saved.id, authorIds, manager);
        return await this.loadDetails({ id: saved.id }, manager);
      } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictError("ISBN_TAKEN");
        throw error;
      }
    });
  }

  /**
   * FR-08 / FR-11 / D-13. The book row is locked for the whole edit. A new `totalCopies` shifts
   * `availableCopies` by the same delta and is refused below the in-use count (loans + holds).
   */
  async updateBook(id: number, body: UpdateBookBody): Promise<BookDetails> {
    return withTransaction(async ({ manager }) => {
      const book = await this.lockBook(id, manager);
      const patch: Partial<Book> = {};

      if (body.title !== undefined) patch.title = body.title;
      if (body.publisher !== undefined) patch.publisher = body.publisher;
      if (body.publicationYear !== undefined) patch.publicationYear = body.publicationYear;
      if (body.language !== undefined) patch.language = body.language;
      if (body.description !== undefined) patch.description = body.description;

      if (body.isbn !== undefined && body.isbn !== book.isbn) {
        await this.assertIsbnFree(body.isbn, id, manager);
        patch.isbn = body.isbn;
      }
      if (body.categoryId !== undefined && body.categoryId !== book.categoryId) {
        await this.assertCategoryExists(body.categoryId, manager);
        patch.categoryId = body.categoryId;
      }
      if (body.authorIds !== undefined) {
        const authorIds = [...new Set(body.authorIds)];
        await this.assertAuthorsExist(authorIds, manager);
        await this.setAuthors(id, authorIds, manager);
      }

      if (body.totalCopies !== undefined && body.totalCopies !== book.totalCopies) {
        const inUse = book.totalCopies - book.availableCopies;
        if (body.totalCopies < inUse) throw new ConflictError("COPIES_BELOW_IN_USE", { inUse });
        const delta = body.totalCopies - book.totalCopies;
        patch.totalCopies = body.totalCopies;
        patch.availableCopies = book.availableCopies + delta;
        // Phase 7: offer added copies to the reservation queue (D-13). For `delta > 0`, each added
        // copy must first go through reservationsService.promoteNextOrRelease(bookId, manager)
        // (FIFO, FR-28), which converts it to a READY hold instead of leaving it available while
        // members wait. Keep it inside this transaction, after the row update below.
      }

      try {
        if (Object.keys(patch).length > 0) await manager.getRepository(Book).update({ id }, patch);
      } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictError("ISBN_TAKEN");
        throw error;
      }
      return this.loadDetails({ id }, manager);
    });
  }

  /**
   * FR-09: refused while a copy is on loan or held, or members are waiting. Idempotent when the
   * book is already archived.
   */
  async archive(id: number): Promise<BookDetails> {
    return withTransaction(async ({ manager }) => {
      const book = await this.lockBook(id, manager);
      if (book.archivedAt === null) {
        const inUse = book.totalCopies - book.availableCopies;
        if (inUse > 0 || (await this.countWaiting(id, manager)) > 0) {
          throw new ConflictError("BOOK_HAS_ACTIVE_LOANS_OR_RESERVATIONS");
        }
        await manager.getRepository(Book).update({ id }, { archivedAt: new Date() });
      }
      return this.loadDetails({ id }, manager);
    });
  }

  /** D-24: archiving is reversible. */
  async unarchive(id: number): Promise<BookDetails> {
    return withTransaction(async ({ manager }) => {
      await this.lockBook(id, manager);
      await manager.getRepository(Book).update({ id }, { archivedAt: null });
      return this.loadDetails({ id }, manager);
    });
  }

  /**
   * Number of members waiting for the book (PENDING reservations; D-33 `queueLength`, FR-09 guard).
   * Phase 7: count `reservations` with status PENDING for `bookId` (wire it through the
   * reservations service); reservations do not exist yet, so nobody is waiting.
   */
  async countWaiting(bookId: number, manager?: EntityManager): Promise<number> {
    void bookId;
    void manager;
    return 0;
  }

  // --- internals -----------------------------------------------------------------------------

  private async loadDetails(where: { id: number } | { isbn: string }, manager?: EntityManager): Promise<BookDetails> {
    const book = (await (await executor(manager))
      .getRepository(Book)
      .findOne({ where, relations: { category: true } })) as BookWithCategory | null;
    if (!book) throw new NotFoundError("BOOK_NOT_FOUND");
    const authors = await this.loadAuthors([book.id], manager);
    return toBookDetails(book, authors.get(book.id) ?? [], await this.countWaiting(book.id, manager));
  }

  /** book id -> authors (ordered by id) for several books in one query. */
  private async loadAuthors(bookIds: number[], manager?: EntityManager): Promise<Map<number, BookAuthorRef[]>> {
    const result = new Map<number, BookAuthorRef[]>();
    if (bookIds.length === 0) return result;
    const rows: { book_id: number; id: number; name: string }[] = await (await executor(manager)).query(
      `SELECT ba.book_id, a.id, a.name
         FROM book_authors ba INNER JOIN authors a ON a.id = ba.author_id
        WHERE ba.book_id = ANY($1::int[])
        ORDER BY ba.book_id, a.id`,
      [bookIds],
    );
    for (const row of rows) {
      const list = result.get(row.book_id) ?? [];
      list.push({ id: row.id, name: row.name });
      result.set(row.book_id, list);
    }
    return result;
  }

  /** `SELECT … FOR UPDATE` on the books row (DATABASE_DESIGN §4.4). */
  private async lockBook(id: number, manager: EntityManager): Promise<Book> {
    const book = await manager
      .getRepository(Book)
      .createQueryBuilder("b")
      .setLock("pessimistic_write")
      .where("b.id = :id", { id })
      .getOne();
    if (!book) throw new NotFoundError("BOOK_NOT_FOUND");
    return book;
  }

  private async assertIsbnFree(isbn: string, exceptId: number | undefined, manager: EntityManager): Promise<void> {
    const qb = manager.getRepository(Book).createQueryBuilder("b").where("b.isbn = :isbn", { isbn });
    if (exceptId !== undefined) qb.andWhere("b.id <> :exceptId", { exceptId });
    if (await qb.getExists()) throw new ConflictError("ISBN_TAKEN");
  }

  private async assertCategoryExists(categoryId: number, manager: EntityManager): Promise<void> {
    if (!(await manager.getRepository(Category).existsBy({ id: categoryId }))) {
      throw new NotFoundError("CATEGORY_NOT_FOUND");
    }
  }

  private async assertAuthorsExist(authorIds: number[], manager: EntityManager): Promise<void> {
    const found = await manager
      .getRepository(Author)
      .createQueryBuilder("a")
      .where("a.id IN (:...authorIds)", { authorIds })
      .getCount();
    if (found !== authorIds.length) throw new NotFoundError("AUTHOR_NOT_FOUND");
  }

  /** Replaces the book's author links with exactly `authorIds`. */
  private async setAuthors(bookId: number, authorIds: number[], manager: EntityManager): Promise<void> {
    await manager.query(`DELETE FROM book_authors WHERE book_id = $1 AND author_id <> ALL($2::int[])`, [
      bookId,
      authorIds,
    ]);
    await manager.query(
      `INSERT INTO book_authors (book_id, author_id) SELECT $1, unnest($2::int[]) ON CONFLICT DO NOTHING`,
      [bookId, authorIds],
    );
  }
}

export const booksService = new BooksService();
