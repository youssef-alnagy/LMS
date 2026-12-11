import "server-only";
import type { EntityManager } from "typeorm";
import { STAFF_ROLES, type UserRole } from "@/enums";
import { Author } from "@/features/authors/server/author.entity";
import { reservationsService } from "@/features/reservations/server/reservations.service";
import { Category } from "@/features/categories/server/category.entity";
import { toPage } from "@/lib/database/base.service";
import { getDataSource } from "@/lib/database/database";
import { isUniqueViolation } from "@/lib/database/search";
import { withTransaction } from "@/lib/database/transaction";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import type { PaginatedResponse } from "@/types/api";
import type { CreateBookBody, ListBooksParams, UpdateBookBody } from "../books.schemas";
import type { BookDetails, BookListItem, RelatedBooks } from "../books.types";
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

const RELATED_LIMIT = 8;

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

  /**
   * Public "more like this": up to 8 books sharing an author, then up to 8 from the same category
   * (excluding those already listed). Archived books and the book itself are never returned; 404
   * for an unknown or archived book, like the details endpoint. Ordered by availability, then title.
   */
  async getRelated(id: number): Promise<RelatedBooks> {
    const source = await this.loadDetails({ id });
    if (source.archived) throw new NotFoundError("BOOK_NOT_FOUND");

    const repo = (await executor()).getRepository(Book);
    const base = () =>
      repo
        .createQueryBuilder("b")
        .innerJoinAndSelect("b.category", "c")
        .where("b.archivedAt IS NULL")
        .andWhere("b.id <> :id", { id })
        .orderBy("(b.availableCopies > 0)", "DESC")
        .addOrderBy("b.title", "ASC")
        .addOrderBy("b.id", "ASC")
        .limit(RELATED_LIMIT);

    const authorIds = source.authors.map((a) => a.id);
    const byAuthors =
      authorIds.length === 0
        ? []
        : ((await base()
            .andWhere(
              `EXISTS (SELECT 1 FROM book_authors ba WHERE ba.book_id = b.id AND ba.author_id = ANY(:authorIds::int[]))`,
              { authorIds },
            )
            .getMany()) as BookWithCategory[]);
    const sameCategory = (await base()
      .andWhere("b.categoryId = :categoryId", { categoryId: source.category.id })
      .andWhere(
        byAuthors.length > 0 ? "b.id <> ALL(:taken::int[])" : "TRUE",
        byAuthors.length > 0 ? { taken: byAuthors.map((b) => b.id) } : {},
      )
      .getMany()) as BookWithCategory[];

    // One query for every author across both lists (no N+1).
    const authors = await this.loadAuthors([...byAuthors, ...sameCategory].map((b) => b.id));
    const toItem = (b: BookWithCategory) => toBookListItem(b, authors.get(b.id) ?? []);
    return { byAuthors: byAuthors.map(toItem), sameCategory: sameCategory.map(toItem) };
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
            coverUrl: body.coverUrl ?? null,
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
    return withTransaction(async ({ manager, afterCommit }) => {
      const book = await this.lockBook(id, manager);
      const patch: Partial<Book> = {};
      let copiesAdded = 0;

      if (body.title !== undefined) patch.title = body.title;
      if (body.publisher !== undefined) patch.publisher = body.publisher;
      if (body.publicationYear !== undefined) patch.publicationYear = body.publicationYear;
      if (body.language !== undefined) patch.language = body.language;
      if (body.description !== undefined) patch.description = body.description;
      if (body.coverUrl !== undefined) patch.coverUrl = body.coverUrl;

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
        // Removed copies come out of the available ones. Added copies are NOT made available here:
        // they are offered to the reservation queue first (D-13), after the row update below.
        if (delta < 0) patch.availableCopies = book.availableCopies + delta;
        else copiesAdded = delta;
      }

      try {
        if (Object.keys(patch).length > 0) await manager.getRepository(Book).update({ id }, patch);
      } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictError("ISBN_TAKEN");
        throw error;
      }
      if (copiesAdded > 0) await reservationsService.releaseCopies(manager, afterCommit, id, copiesAdded);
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

  /** Dashboard: catalogue size without archived titles. `copiesAvailable` is what can be issued today. */
  async totals(): Promise<{ titles: number; copiesTotal: number; copiesAvailable: number }> {
    const manager = await executor();
    const rows: { titles: string; total: string; available: string }[] = await manager.query(
      `SELECT COUNT(*)::text AS titles, COALESCE(SUM(total_copies), 0)::text AS total, COALESCE(SUM(available_copies), 0)::text AS available FROM books WHERE archived_at IS NULL`,
    );
    const row = rows[0];
    return { titles: Number(row?.titles ?? 0), copiesTotal: Number(row?.total ?? 0), copiesAvailable: Number(row?.available ?? 0) };
  }

  /** Members waiting for the book (PENDING reservations): `queueLength` and the FR-09 archive guard. */
  async countWaiting(bookId: number, manager?: EntityManager): Promise<number> {
    return reservationsService.countPending(bookId, manager);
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
