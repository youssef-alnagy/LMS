/**
 * Demo data for the university demonstration (`npm run db:seed -- --demo`). The rows live in
 * seeds/data (01-users to 04-books, loaded and checked by seed-demo-data.ts); this file writes them in
 * that order, after checking every data file, so nothing is written if any row is inconsistent. Idempotent: categories are matched by name, authors by
 * name, books by ISBN and users by email, so re-running never duplicates anything. Existing users,
 * categories and book copies are left untouched; an existing author's profile and an existing book's
 * edition, cover and description are refreshed from the data file when they differ, so re-running
 * `db:seed -- --demo` picks up corrected texts and new covers.
 *
 * Demo credentials (in addition to the Admin from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD):
 *   librarian@library.local   Librarian123   LIBRARIAN, ACTIVE
 *   member1@library.local     Member123      MEMBER, ACTIVE
 *   member2@library.local     Member123      MEMBER, ACTIVE
 *   pending@library.local     Member123      MEMBER, PENDING (awaiting approval, UC-09)
 * The other staff and members in data/01-users.json use the same passwords (Librarian123 / Member123).
 *
 * Loans, reservations and fines come from seed-circulation.ts, which run-seed.ts calls after this.
 */
import type { DataSource } from "typeorm";
import { Author } from "@/features/authors/server/author.entity";
import { isValidIsbn } from "@/features/books/isbn";
import { Book } from "@/features/books/server/book.entity";
import { booksService } from "@/features/books/server/books.service";
import { Category } from "@/features/categories/server/category.entity";
import { User } from "@/features/users/server/user.entity";
import { hashPassword } from "@/lib/auth/password";
import {
  AUTHORS,
  type AuthorKey,
  BOOKS,
  CATEGORIES,
  LEGACY_CATEGORY_NAMES,
  USERS,
  validateDemoData,
} from "./seed-demo-data";

export async function seedDemo(dataSource: DataSource): Promise<void> {
  validateDemoData();
  const created = { users: 0, categories: 0, authors: 0, books: 0, refreshed: 0 };

  const users = dataSource.getRepository(User);
  for (const u of USERS) {
    if (await users.existsBy({ email: u.email })) continue;
    await users.insert({
      fullName: u.fullName,
      email: u.email,
      passwordHash: await hashPassword(u.password),
      role: u.role,
      status: u.status,
      preferredLanguage: u.language,
      phone: u.phone,
    });
    created.users++;
  }

  const categoryRepo = dataSource.getRepository(Category);
  const categoryIds = new Map<string, number>();
  for (const c of CATEGORIES) {
    // Earlier demo seeds stored mixed "English (Arabic)" names; rename those rows once (idempotent).
    const legacy = LEGACY_CATEGORY_NAMES[c.name];
    if (legacy && !(await categoryRepo.existsBy({ name: c.name }))) {
      await categoryRepo.update({ name: legacy }, { name: c.name });
    }
    let row = await categoryRepo.findOneBy({ name: c.name });
    if (!row) {
      row = await categoryRepo.save(
        categoryRepo.create({ name: c.name, description: c.description }),
      );
      created.categories++;
    }
    categoryIds.set(c.name, row.id);
  }

  const authorRepo = dataSource.getRepository(Author);
  const authorIds = new Map<AuthorKey, number>();
  for (const [key, a] of Object.entries(AUTHORS) as [AuthorKey, (typeof AUTHORS)[AuthorKey]][]) {
    const profile = {
      biography: a.biography,
      achievements: a.achievements,
      nationality: a.nationality,
      birthYear: a.birthYear,
      deathYear: a.deathYear,
    };
    let row = await authorRepo.findOneBy({ name: a.name });
    if (!row) {
      row = await authorRepo.save(authorRepo.create({ name: a.name, ...profile }));
      created.authors++;
    } else if (
      (Object.keys(profile) as (keyof typeof profile)[]).some((key) => row?.[key] !== profile[key])
    ) {
      // Refresh the profile fields only (idempotent); the name is the match key.
      await authorRepo.update({ id: row.id }, profile);
      created.refreshed++;
    }
    authorIds.set(key, row.id);
  }

  const bookRepo = dataSource.getRepository(Book);
  for (const b of BOOKS) {
    if (!isValidIsbn(b.isbn)) {
      throw new Error(`Demo book "${b.title}" has an invalid ISBN ${b.isbn}`);
    }
    const existing =
      (await bookRepo.findOneBy({ isbn: b.isbn })) ??
      (b.previousIsbn ? await bookRepo.findOneBy({ isbn: b.previousIsbn }) : null);
    if (existing) {
      // Refresh edition and presentation fields only (idempotent); copies, authors and the rest stay untouched.
      const refresh = {
        isbn: b.isbn,
        publisher: b.publisher,
        publicationYear: b.year,
        coverUrl: b.coverUrl ?? null,
        description: b.description,
      };
      const changed = (Object.keys(refresh) as (keyof typeof refresh)[]).some(
        (key) => existing[key] !== refresh[key],
      );
      if (changed) {
        await bookRepo.update({ id: existing.id }, refresh);
        created.refreshed++;
      }
      continue;
    }
    await booksService.createBook({
      title: b.title,
      isbn: b.isbn,
      authorIds: b.authors.map((key) => authorIds.get(key) as number),
      categoryId: categoryIds.get(b.category) as number,
      publisher: b.publisher,
      publicationYear: b.year,
      language: b.language,
      description: b.description,
      coverUrl: b.coverUrl ?? null,
      totalCopies: b.copies,
    });
    created.books++;
  }

  console.log(
    `Demo data: ${created.users} users, ${created.categories} categories, ${created.authors} authors, ${created.books} books created, ${created.refreshed} refreshed.`,
  );
}
