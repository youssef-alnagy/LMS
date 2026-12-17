/**
 * Checks the demo data files against each other before anything is written: every reference points
 * at a row that exists, keys are unique, statuses are real values and dates come in order. Rules that
 * need the library policy (loan limit, free copies, fines) are checked in loans.ts, reservations.ts
 * and derived.ts. Throws one error listing every problem.
 */
import { FineStatus, Language, ReservationStatus, UserRole, UserStatus } from "@/enums";
import { BOOK_LANGUAGES } from "@/constants/book-languages";
import { isValidIsbn } from "@/features/books/isbn";
import {
  AUTHORS,
  BOOKS,
  CATEGORIES,
  DEMO_HISTORY_DAYS,
  FINES,
  LOANS,
  RESERVATIONS,
  USERS,
} from "./data";
import type { DemoLoan, DemoUser } from "./types";

const STAFF: UserRole[] = [UserRole.LIBRARIAN, UserRole.ADMIN];

export function validateDemoData(): void {
  const errors: string[] = [];
  const check = (ok: boolean, message: string) => {
    if (!ok) errors.push(message);
  };
  const isOneOf = (value: string, allowed: object) =>
    (Object.values(allowed) as string[]).includes(value);
  const inHistory = (days: number | undefined, label: string) =>
    check(
      days === undefined || (Number.isInteger(days) && days >= 0 && days < DEMO_HISTORY_DAYS),
      `${label}: must be 0 to ${DEMO_HISTORY_DAYS - 1} days ago`,
    );

  // Users: login looks emails up in lower case.
  const users = new Map<string, DemoUser>();
  for (const u of USERS) {
    check(u.email === u.email.trim().toLowerCase(), `User ${u.email}: email not in lower case`);
    check(!users.has(u.email), `User ${u.email}: listed twice`);
    check(isOneOf(u.role, UserRole), `User ${u.email}: unknown role ${u.role}`);
    check(isOneOf(u.status, UserStatus), `User ${u.email}: unknown status ${u.status}`);
    check(isOneOf(u.language, Language), `User ${u.email}: unknown language ${u.language}`);
    users.set(u.email, u);
  }
  /** A member may be SUSPENDED now and still have borrowed earlier. */
  const user = (email: string, roles: UserRole[], statuses: UserStatus[], label: string) => {
    const u = users.get(email);
    check(!!u && roles.includes(u.role), `${label}: ${email} is not a ${roles.join("/")} user`);
    check(!u || statuses.includes(u.status), `${label}: ${email} is ${u?.status}`);
  };

  // Categories: names are unique regardless of case in the database.
  const categories = new Set<string>();
  for (const c of CATEGORIES) {
    check(!categories.has(c.name.toLowerCase()), `Category ${c.name}: listed twice`);
    categories.add(c.name.toLowerCase());
  }
  const categoryNames = new Set(CATEGORIES.map((c) => c.name));

  // Authors: authors.ts matches them by name.
  const authorNames = new Set<string>();
  for (const [key, a] of Object.entries(AUTHORS)) {
    check(!authorNames.has(a.name), `Author ${key}: name ${a.name} used twice`);
    authorNames.add(a.name);
    check(
      a.birthYear === null || a.deathYear === null || a.birthYear < a.deathYear,
      `Author ${key}: born after death`,
    );
  }

  // Books.
  const books = new Set<string>();
  for (const b of BOOKS) {
    const label = `Book ${b.isbn}`;
    check(isValidIsbn(b.isbn), `${label}: invalid ISBN`);
    check(!books.has(b.isbn), `${label}: listed twice`);
    books.add(b.isbn);
    check(categoryNames.has(b.category), `${label}: unknown category ${b.category}`);
    check(b.authors.length > 0, `${label}: no author`);
    for (const key of b.authors) check(key in AUTHORS, `${label}: unknown author ${key}`);
    check(BOOK_LANGUAGES.includes(b.language), `${label}: unknown language ${b.language}`);
    check(Number.isInteger(b.copies) && b.copies >= 1, `${label}: copies must be 1 or more`);
  }
  for (const b of BOOKS) {
    if (b.previousIsbn) check(!books.has(b.previousIsbn), `Book ${b.isbn}: previousIsbn in use`);
  }

  // Loans.
  const loans = new Map<string, DemoLoan>();
  for (const l of LOANS) {
    const label = `Loan ${l.key}`;
    check(!loans.has(l.key), `${label}: key used twice`);
    loans.set(l.key, l);
    check(books.has(l.isbn), `${label}: book ${l.isbn} is not in 04-books.json`);
    user(l.member, [UserRole.MEMBER], [UserStatus.ACTIVE, UserStatus.SUSPENDED], label);
    user(l.issuedBy, STAFF, [UserStatus.ACTIVE], label);
    inHistory(l.issuedDaysAgo, `${label} issuedDaysAgo`);
    inHistory(l.returnedDaysAgo, `${label} returnedDaysAgo`);
    check((l.returnedDaysAgo ?? 0) <= l.issuedDaysAgo, `${label}: returned before it was issued`);
    check(
      l.renewals === undefined || (Number.isInteger(l.renewals) && l.renewals >= 0),
      `${label}: renewals must be 0 or more`,
    );
  }

  // Fines: one per returned loan; whether it was late is checked in loans.ts.
  const fined = new Set<string>();
  for (const f of FINES) {
    const label = `Fine on ${f.loan}`;
    check(loans.get(f.loan)?.returnedDaysAgo !== undefined, `${label}: no returned loan ${f.loan}`);
    check(!fined.has(f.loan), `${label}: listed twice`);
    fined.add(f.loan);
    check(isOneOf(f.status, FineStatus), `${label}: unknown status ${f.status}`);
    check(
      (f.status === FineStatus.PAID) === (f.collectedBy !== undefined),
      `${label}: collectedBy is set exactly when the fine is PAID`,
    );
    if (f.collectedBy) user(f.collectedBy, STAFF, [UserStatus.ACTIVE], label);
    check(
      (f.status === FineStatus.WAIVED) === (f.reason !== undefined),
      `${label}: reason is set exactly when the fine is WAIVED`,
    );
  }

  // Reservations.
  const reservations = new Set<string>();
  const fulfilled = new Set<string>();
  for (const r of RESERVATIONS) {
    const label = `Reservation ${r.key}`;
    check(!reservations.has(r.key), `${label}: key used twice`);
    reservations.add(r.key);
    check(books.has(r.isbn), `${label}: book ${r.isbn} is not in 04-books.json`);
    user(r.member, [UserRole.MEMBER], [UserStatus.ACTIVE], label);
    check(isOneOf(r.status, ReservationStatus), `${label}: unknown status ${r.status}`);
    inHistory(r.reservedDaysAgo, `${label} reservedDaysAgo`);
    const held = r.status === ReservationStatus.READY || r.status === ReservationStatus.EXPIRED;
    check(held === (r.heldDaysAgo !== undefined), `${label}: heldDaysAgo only for READY/EXPIRED`);
    check((r.heldDaysAgo ?? 0) <= r.reservedDaysAgo, `${label}: held before it was reserved`);
    const isFulfilled = r.status === ReservationStatus.FULFILLED;
    check(isFulfilled === (r.loanKey !== undefined), `${label}: loanKey only for FULFILLED`);
    if (!r.loanKey) continue;
    const loan = loans.get(r.loanKey);
    check(!fulfilled.has(r.loanKey), `${label}: loan ${r.loanKey} fulfils two holds`);
    fulfilled.add(r.loanKey);
    check(
      !!loan && loan.isbn === r.isbn && loan.member === r.member,
      `${label}: must point at the same member's loan of the same book`,
    );
    check(
      !loan || loan.issuedDaysAgo <= r.reservedDaysAgo,
      `${label}: reserved after the loan it became`,
    );
  }

  if (errors.length > 0) {
    throw new Error(`Demo data in seeds/data is inconsistent:\n- ${errors.join("\n- ")}`);
  }
}
