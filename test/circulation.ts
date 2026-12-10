import { Language, UserRole, UserStatus } from "@/enums";
import { authorsService } from "@/features/authors/server/authors.service";
import { booksService } from "@/features/books/server/books.service";
import { createBookSchema } from "@/features/books/books.schemas";
import { categoriesService } from "@/features/categories/server/categories.service";
import { PolicySettings } from "@/features/policies/server/policy-settings.entity";
import type { User } from "@/features/users/server/user.entity";
import { getDataSource, repo } from "@/lib/database/database";
import { insertUser } from "./people";

/** Inserts the singleton policy row (resetDatabase truncates it) with optional overrides. */
export async function seedPolicy(overrides: Partial<Omit<PolicySettings, "updatedBy">> = {}): Promise<PolicySettings> {
  const policies = await repo(PolicySettings);
  return policies.save(policies.create({ id: 1, ...overrides }));
}

let isbnCounter = 0;
/** A checksum-valid, unique ISBN-13 (978 + 9 serial digits + check digit). */
export function nextIsbn(): string {
  isbnCounter += 1;
  const body = `978${String(100000000 + isbnCounter).padStart(9, "0")}`;
  const sum = [...body].reduce((acc, ch, i) => acc + Number(ch) * (i % 2 === 0 ? 1 : 3), 0);
  return `${body}${(10 - (sum % 10)) % 10}`;
}

/** Category + author + one book with `copies` copies. */
export async function createBook(over: { title?: string; copies?: number; isbn?: string } = {}) {
  const category = await categoriesService.createCategory({ name: `Cat ${nextIsbn()}`, description: null });
  const author = await authorsService.createAuthor({ name: `Author ${nextIsbn()}`, biography: null });
  return booksService.createBook(
    createBookSchema.parse({
      title: over.title ?? "Test Book",
      isbn: over.isbn ?? nextIsbn(),
      authorIds: [author.id],
      categoryId: category.id,
      language: "en",
      totalCopies: over.copies ?? 1,
    }),
  );
}

export async function createMember(overrides: Partial<User> = {}): Promise<User> {
  return insertUser({ role: UserRole.MEMBER, status: UserStatus.ACTIVE, preferredLanguage: Language.EN, ...overrides });
}

export async function createLibrarian(overrides: Partial<User> = {}): Promise<User> {
  return insertUser({ role: UserRole.LIBRARIAN, status: UserStatus.ACTIVE, ...overrides });
}

export interface BookCounts {
  total: number;
  available: number;
  open: number;
  held: number;
}

/** Re-derives the copy invariant: available = total − (ACTIVE+OVERDUE loans) − READY reservations. */
export async function bookCounts(bookId: number): Promise<BookCounts> {
  const dataSource = await getDataSource();
  const [row] = await dataSource.query(
    `SELECT b.total_copies AS total, b.available_copies AS available,
            (SELECT count(*) FROM loans l WHERE l.book_id = b.id AND l.status IN ('ACTIVE','OVERDUE'))::int AS open,
            (SELECT count(*) FROM reservations r WHERE r.book_id = b.id AND r.status = 'READY')::int AS held
       FROM books b WHERE b.id = $1`,
    [bookId],
  );
  return row as BookCounts;
}

export async function expectInvariant(bookId: number): Promise<BookCounts> {
  const counts = await bookCounts(bookId);
  if (counts.available !== counts.total - counts.open - counts.held) {
    throw new Error(`Copy invariant broken for book ${bookId}: ${JSON.stringify(counts)}`);
  }
  return counts;
}
