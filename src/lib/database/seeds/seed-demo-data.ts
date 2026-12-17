/**
 * Demo data for `npm run db:seed -- --demo`. The rows live in ./data, one JSON file per table,
 * numbered in the order they are seeded, so nothing is written before the rows it refers to:
 *
 *   01-users         staff and members (seed-demo.ts)
 *   02-categories    (seed-demo.ts)
 *   03-authors       keyed by a short id that books refer to (seed-demo.ts)
 *   04-books         `authors` are author ids, `category` a category name, `copies` the total copies
 *                    (seed-demo.ts)
 *   05-loans         by ISBN and email, dated in days before the library's today (seed-circulation.ts)
 *   06-fines         one per late return, by loan key; amount and reason come from the fine rules
 *   07-reservations  by ISBN and email; a FULFILLED one names the loan it became
 *
 * Notifications, audit entries and each book's available copies are not stored here: seed-circulation.ts
 * derives them from the rows above, so they always agree with them.
 *
 * `validateDemoData` checks the files against each other before anything is written, and
 * seed-circulation.ts then checks the circulation rows against the library policy.
 */
import { BOOK_LANGUAGES, type BookLanguage } from "@/constants/book-languages";
import { FineStatus, Language, ReservationStatus, UserRole, UserStatus } from "@/enums";
import { isValidIsbn } from "@/features/books/isbn";
import usersJson from "./data/01-users.json";
import categoriesJson from "./data/02-categories.json";
import authorsJson from "./data/03-authors.json";
import booksJson from "./data/04-books.json";
import loansJson from "./data/05-loans.json";
import finesJson from "./data/06-fines.json";
import reservationsJson from "./data/07-reservations.json";

export interface DemoUser {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  status: UserStatus;
  language: Language;
  phone: string | null;
}

export interface DemoCategory {
  name: string;
  description: string;
}

export interface DemoAuthor {
  name: string;
  biography: string | null;
  achievements: string | null;
  nationality: string | null;
  birthYear: number | null;
  deathYear: number | null;
}

export type AuthorKey = keyof typeof authorsJson;

export interface DemoBook {
  isbn: string;
  title: string;
  authors: AuthorKey[];
  category: string;
  language: BookLanguage;
  year: number;
  publisher: string;
  copies: number;
  description: string;
  coverUrl?: string | null;
  /** The ISBN an earlier demo seed used for this book; the row is found by it and corrected. */
  previousIsbn?: string;
}

export interface DemoLoan {
  key: string;
  isbn: string;
  member: string;
  issuedBy: string;
  issuedDaysAgo: number;
  renewals?: number;
  /** Left out for a loan that is still out (ACTIVE, or OVERDUE once past its due date). */
  returnedDaysAgo?: number;
}

/** How a late return's fine was settled; a fine is paid or waived the day after the return. */
export interface DemoFine {
  loan: string;
  status: FineStatus;
  /** PAID only: the staff member who took the payment. */
  collectedBy?: string;
  /** WAIVED only. */
  reason?: string;
}

export interface DemoReservation {
  key: string;
  isbn: string;
  member: string;
  reservedDaysAgo: number;
  status: ReservationStatus;
  /** READY: the day the copy was held. EXPIRED: the day the hold was offered. */
  heldDaysAgo?: number;
  /** FULFILLED: the loan the hold became. */
  loanKey?: string;
}

export const USERS = usersJson as DemoUser[];
export const CATEGORIES: DemoCategory[] = categoriesJson;
export const AUTHORS: Record<AuthorKey, DemoAuthor> = authorsJson;
export const BOOKS = booksJson as DemoBook[];
export const LOANS: DemoLoan[] = loansJson;
export const FINES = finesJson as DemoFine[];
export const RESERVATIONS = reservationsJson as DemoReservation[];

/** Earlier demo seeds stored mixed "English (Arabic)" category names; seed-demo renames them once. */
export const LEGACY_CATEGORY_NAMES: Record<string, string> = {
  Programming: "Programming (البرمجة)",
  Fiction: "Fiction (روايات)",
  Science: "Science (العلوم)",
  History: "History (التاريخ)",
  Psychology: "Psychology (علم النفس)",
  Poetry: "Poetry (الشعر)",
};

/**
 * The demo history starts this many days before today: seed-circulation dates the demo users and
 * catalogue then, and every loan and reservation must come after it.
 */
export const DEMO_HISTORY_DAYS = 90;

const STAFF_ROLES: UserRole[] = [UserRole.LIBRARIAN, UserRole.ADMIN];

/** Checks the data files against each other and the table limits; throws listing every problem. */
export function validateDemoData(): void {
  const errors: string[] = [];
  const check = (ok: boolean, message: string) => {
    if (!ok) errors.push(message);
  };
  const isOneOf = (value: string, allowed: object) =>
    (Object.values(allowed) as string[]).includes(value);
  const daysAgo = (value: number | undefined, label: string) =>
    check(
      value === undefined || (Number.isInteger(value) && value >= 0 && value < DEMO_HISTORY_DAYS),
      `${label}: must be a whole number of days from 0 to ${DEMO_HISTORY_DAYS - 1}`,
    );

  // 01 users
  const users = new Map<string, DemoUser>();
  for (const u of USERS) {
    const email = u.email.trim().toLowerCase();
    check(email === u.email, `User ${u.email}: email must be lower case without spaces`);
    check(!users.has(email), `User ${u.email}: listed twice`);
    check(u.fullName.length > 0 && u.fullName.length <= 150, `User ${u.email}: name length`);
    check(u.password.length >= 8, `User ${u.email}: password shorter than 8 characters`);
    check(isOneOf(u.role, UserRole), `User ${u.email}: unknown role ${u.role}`);
    check(isOneOf(u.status, UserStatus), `User ${u.email}: unknown status ${u.status}`);
    check(isOneOf(u.language, Language), `User ${u.email}: unknown language ${u.language}`);
    check(u.phone === null || u.phone.length <= 30, `User ${u.email}: phone longer than 30`);
    users.set(email, u);
  }
  /** `statuses`: what the user may be now (a member can be suspended after borrowing). */
  const knownUser = (
    email: string,
    roles: UserRole[],
    label: string,
    statuses: UserStatus[] = [UserStatus.ACTIVE],
  ) => {
    const u = users.get(email);
    check(!!u, `${label}: user ${email} is not in 01-users.json`);
    if (!u) return;
    check(
      roles.includes(u.role),
      `${label}: ${email} is ${u.role}, expected ${roles.join(" or ")}`,
    );
    check(statuses.includes(u.status), `${label}: ${email} is ${u.status}`);
  };

  // 02 categories (names are unique regardless of case in the database)
  const categories = new Set<string>();
  for (const c of CATEGORIES) {
    check(!categories.has(c.name.toLowerCase()), `Category ${c.name}: listed twice`);
    check(c.name.length > 0 && c.name.length <= 100, `Category ${c.name}: name length`);
    categories.add(c.name.toLowerCase());
  }

  // 03 authors
  const authorNames = new Set<string>();
  for (const [key, a] of Object.entries(AUTHORS)) {
    check(!authorNames.has(a.name), `Author ${key}: name ${a.name} used by another author`);
    authorNames.add(a.name);
    check(a.name.length > 0 && a.name.length <= 150, `Author ${key}: name length`);
    check((a.nationality ?? "").length <= 100, `Author ${key}: nationality longer than 100`);
    check(
      a.birthYear === null || a.deathYear === null || a.birthYear < a.deathYear,
      `Author ${key}: born after death`,
    );
  }

  // 04 books
  const books = new Map<string, DemoBook>();
  const previousIsbns = new Set<string>();
  for (const b of BOOKS) {
    const label = `Book ${b.isbn} (${b.title})`;
    check(isValidIsbn(b.isbn), `${label}: invalid ISBN`);
    check(!books.has(b.isbn) && !previousIsbns.has(b.isbn), `${label}: ISBN listed twice`);
    books.set(b.isbn, b);
    if (b.previousIsbn) {
      check(!books.has(b.previousIsbn), `${label}: previousIsbn is another book's ISBN`);
      previousIsbns.add(b.previousIsbn);
    }
    check(b.title.length > 0 && b.title.length <= 300, `${label}: title length`);
    check(b.publisher.length <= 200, `${label}: publisher longer than 200`);
    check((b.coverUrl ?? "").length <= 500, `${label}: cover URL longer than 500`);
    check(categories.has(b.category.toLowerCase()), `${label}: unknown category ${b.category}`);
    check(b.authors.length > 0, `${label}: no author`);
    for (const key of b.authors) check(key in AUTHORS, `${label}: unknown author ${key}`);
    check(BOOK_LANGUAGES.includes(b.language), `${label}: unknown language ${b.language}`);
    check(Number.isInteger(b.copies) && b.copies >= 1, `${label}: copies must be 1 or more`);
  }

  // 05 loans
  const loans = new Map<string, DemoLoan>();
  for (const l of LOANS) {
    const label = `Loan ${l.key}`;
    check(!loans.has(l.key), `${label}: key used twice`);
    loans.set(l.key, l);
    check(books.has(l.isbn), `${label}: book ${l.isbn} is not in 04-books.json`);
    knownUser(l.member, [UserRole.MEMBER], label, [UserStatus.ACTIVE, UserStatus.SUSPENDED]);
    knownUser(l.issuedBy, STAFF_ROLES, label);
    daysAgo(l.issuedDaysAgo, `${label} issuedDaysAgo`);
    daysAgo(l.returnedDaysAgo, `${label} returnedDaysAgo`);
    check(
      l.returnedDaysAgo === undefined || l.returnedDaysAgo <= l.issuedDaysAgo,
      `${label}: returned before it was issued`,
    );
    check(
      l.renewals === undefined || (Number.isInteger(l.renewals) && l.renewals >= 0),
      `${label}: renewals must be 0 or more`,
    );
  }

  // 06 fines
  const finedLoans = new Set<string>();
  for (const f of FINES) {
    const label = `Fine on ${f.loan}`;
    const loan = loans.get(f.loan);
    check(!!loan, `${label}: loan is not in 05-loans.json`);
    check(!finedLoans.has(f.loan), `${label}: listed twice`);
    finedLoans.add(f.loan);
    check(loan?.returnedDaysAgo !== undefined, `${label}: the loan has not been returned`);
    check(isOneOf(f.status, FineStatus), `${label}: unknown status ${f.status}`);
    if (f.status === FineStatus.PAID && f.collectedBy) knownUser(f.collectedBy, STAFF_ROLES, label);
    check(
      (f.status === FineStatus.PAID) === (f.collectedBy !== undefined),
      `${label}: collectedBy is set exactly when the fine is PAID`,
    );
    check(
      (f.status === FineStatus.WAIVED) === (f.reason !== undefined),
      `${label}: reason is set exactly when the fine is WAIVED`,
    );
  }

  // 07 reservations
  const reservationKeys = new Set<string>();
  const fulfilledLoans = new Set<string>();
  for (const r of RESERVATIONS) {
    const label = `Reservation ${r.key}`;
    check(!reservationKeys.has(r.key), `${label}: key used twice`);
    reservationKeys.add(r.key);
    check(books.has(r.isbn), `${label}: book ${r.isbn} is not in 04-books.json`);
    knownUser(r.member, [UserRole.MEMBER], label);
    check(isOneOf(r.status, ReservationStatus), `${label}: unknown status ${r.status}`);
    daysAgo(r.reservedDaysAgo, `${label} reservedDaysAgo`);
    const held = r.status === ReservationStatus.READY || r.status === ReservationStatus.EXPIRED;
    check(held === (r.heldDaysAgo !== undefined), `${label}: heldDaysAgo only for READY/EXPIRED`);
    check(
      r.heldDaysAgo === undefined || r.heldDaysAgo <= r.reservedDaysAgo,
      `${label}: held before it was reserved`,
    );
    const fulfilled = r.status === ReservationStatus.FULFILLED;
    check(fulfilled === (r.loanKey !== undefined), `${label}: loanKey only for FULFILLED`);
    if (r.loanKey) {
      const loan = loans.get(r.loanKey);
      check(!fulfilledLoans.has(r.loanKey), `${label}: loan ${r.loanKey} fulfils two holds`);
      fulfilledLoans.add(r.loanKey);
      check(
        !!loan && loan.isbn === r.isbn && loan.member === r.member,
        `${label}: must point at the same member's loan of the same book`,
      );
      check(
        !loan || loan.issuedDaysAgo <= r.reservedDaysAgo,
        `${label}: its loan was issued before the reservation was made`,
      );
    }
  }

  if (errors.length > 0) {
    throw new Error(`Demo data in seeds/data is inconsistent:\n- ${errors.join("\n- ")}`);
  }
}
