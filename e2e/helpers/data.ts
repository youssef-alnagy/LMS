import type { PlaywrightWorkerArgs } from "@playwright/test";
import { E2E_BASE_URL } from "../env";
import { loginApi, type Api } from "./api";
import { backdateLoan } from "./db";

export const uid = (): string => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Random, check-digit-valid ISBN-13 (the app validates the checksum). Digits only. */
export function randomIsbn(): string {
  const digits = "978" + Array.from({ length: 9 }, () => Math.floor(Math.random() * 10)).join("");
  const sum = [...digits].reduce((acc, d, i) => acc + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
  return digits + String((10 - (sum % 10)) % 10);
}

export const PASSWORD = "Passw0rdE2E";

export interface Member {
  id: number;
  fullName: string;
  email: string;
  password: string;
}
export interface BookRef {
  id: number;
  title: string;
  isbn: string;
}
export interface LoanRef {
  id: number;
  dueDate: string;
  book: BookRef;
}

interface Paged<T> {
  data: T[];
}

/**
 * Creates an ACTIVE member through the staff API (the desk flow, SRS §2.6). The member's
 * `preferredLanguage` (default "en") decides the language of the e-mails and notifications the app
 * writes for them, so a test that reads those in the Arabic project passes its `lng`.
 */
export async function createMember(
  staff: Api,
  overrides: Partial<{ fullName: string; email: string; preferredLanguage: "ar" | "en" }> = {},
): Promise<Member> {
  const id = uid();
  const body = {
    fullName: overrides.fullName ?? `E2E Member ${id}`,
    email: overrides.email ?? `e2e.${id}@library.local`,
    password: PASSWORD,
    preferredLanguage: overrides.preferredLanguage ?? "en",
  };
  const member = await staff.ok(staff.post<{ id: number }>("/api/members", body));
  return { id: member.id, fullName: body.fullName, email: body.email, password: PASSWORD };
}

/**
 * A seeded author/category: the first one that already has books. Tests running in parallel create
 * their own authors and categories (and delete them), so "the first in the list" is not stable.
 */
export async function seededRef<T extends { id: number; bookCount: number }>(staff: Api, path: "/api/authors" | "/api/categories") {
  const list = await staff.ok(staff.get<Paged<T>>(`${path}?limit=100`));
  const ref = list.data.find((item) => item.bookCount > 0);
  if (!ref) throw new Error(`No seeded entry with books in ${path}`);
  return ref;
}

let refs: { authorId: number; categoryId: number } | undefined;
/** Any seeded author and category: tests must not depend on their names. */
async function catalogueRefs(staff: Api) {
  if (refs) return refs;
  const [author, category] = await Promise.all([seededRef(staff, "/api/authors"), seededRef(staff, "/api/categories")]);
  refs = { authorId: author.id, categoryId: category.id };
  return refs;
}

/** Creates a fresh book with a unique title and ISBN so tests never share copies. */
export async function createBook(staff: Api, overrides: Partial<{ title: string; copies: number }> = {}): Promise<BookRef> {
  const { authorId, categoryId } = await catalogueRefs(staff);
  const body = {
    title: overrides.title ?? `E2E Book ${uid()}`,
    isbn: randomIsbn(),
    authorIds: [authorId],
    categoryId,
    language: "en",
    publisher: "E2E Press",
    publicationYear: 2020,
    totalCopies: overrides.copies ?? 1,
  };
  const book = await staff.ok(staff.post<{ id: number }>("/api/books", body));
  return { id: book.id, title: body.title, isbn: body.isbn };
}

export async function issueLoan(staff: Api, memberId: number, book: BookRef): Promise<LoanRef> {
  const loan = await staff.ok(staff.post<{ id: number; dueDate: string }>("/api/loans", { memberId, bookId: book.id }));
  return { id: loan.id, dueDate: loan.dueDate, book };
}

export interface FineRef {
  id: number;
  amount: string;
  member: Member;
  book: BookRef;
}

/** Gives `member` an UNPAID fine: issues a fresh book, makes the loan 3 days late and returns it. */
export async function createUnpaidFine(staff: Api, member: Member): Promise<FineRef> {
  const book = await createBook(staff);
  const loan = await issueLoan(staff, member.id, book);
  await backdateLoan(loan.id, 3);
  const result = await staff.ok(staff.post<{ fine: { id: number; amount: string } | null }>(`/api/loans/${loan.id}/return`));
  if (!result.fine) throw new Error("Expected the late return to create a fine");
  return { id: result.fine.id, amount: result.fine.amount, member, book };
}

/** A PENDING self-registration (UC-02) that staff can approve (UC-09). Needs no session. */
export async function registerPending(playwright: PlaywrightWorkerArgs["playwright"]): Promise<Member> {
  const id = uid();
  const body = { fullName: `E2E Pending ${id}`, email: `e2e.pending.${id}@library.local`, password: PASSWORD, preferredLanguage: "en" };
  const ctx = await playwright.request.newContext({ baseURL: E2E_BASE_URL });
  const res = await ctx.post("/api/auth/register", { data: body, headers: { origin: E2E_BASE_URL } });
  await ctx.dispose();
  if (!res.ok()) throw new Error(`Registration failed: ${res.status()} ${await res.text()}`);
  const staff = await loginApi(playwright, { email: "librarian@library.local", password: "Librarian123" });
  const list = await staff.ok(staff.get<Paged<{ id: number }>>(`/api/members?search=${encodeURIComponent(body.email)}`));
  await staff.dispose();
  return { id: list.data[0]!.id, fullName: body.fullName, email: body.email, password: PASSWORD };
}
