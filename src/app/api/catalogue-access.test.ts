// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole } from "@/enums";
import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/auth/session-cookie";

/**
 * Route-level access matrix for the catalogue (API_DESIGN §4): the real route handlers run with a
 * mocked session and stubbed services, so only the apiHandler role/validation wiring is tested.
 */
const mocks = vi.hoisted(() => {
  /** A service stub whose every method is a (memoised) spy resolving `{ ok: true }`. */
  const stub = () => {
    const spies: Record<string, ReturnType<typeof vi.fn>> = {};
    return new Proxy(spies, {
      get: (target, key: string) => (target[key] ??= vi.fn(async () => ({ ok: true }))),
    });
  };
  return { resolveSession: vi.fn(), books: stub(), authors: stub(), categories: stub() };
});
vi.mock("@/lib/auth/current-user", () => ({ resolveSession: mocks.resolveSession }));
vi.mock("@/lib/auth/session", async () => ({
  ...(await vi.importActual<object>("@/lib/auth/session-cookie")),
  refreshSession: vi.fn(),
}));
vi.mock("@/features/books/server/books.service", () => ({ booksService: mocks.books }));
vi.mock("@/features/authors/server/authors.service", () => ({ authorsService: mocks.authors }));
vi.mock("@/features/categories/server/categories.service", () => ({ categoriesService: mocks.categories }));

import * as authorRoot from "./authors/route";
import * as authorOne from "./authors/[id]/route";
import * as bookRoot from "./books/route";
import * as bookOne from "./books/[id]/route";
import * as bookRelated from "./books/[id]/related/route";
import * as bookArchive from "./books/[id]/archive/route";
import * as bookUnarchive from "./books/[id]/unarchive/route";
import * as bookIsbn from "./books/by-isbn/[isbn]/route";
import * as categoryRoot from "./categories/route";
import * as categoryOne from "./categories/[id]/route";

type Handler = (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<Response>;
type Who = "anonymous" | UserRole;

function session(role: UserRole) {
  return {
    user: { id: 5, fullName: "U", email: "u@test.local", role, preferredLanguage: "en" },
    claims: { userId: 5, role, issuedAt: Math.floor(Date.now() / 1000) },
  };
}

async function call(handler: Handler, method: string, who: Who, params: Record<string, string> = {}, body?: unknown) {
  mocks.resolveSession.mockResolvedValue(who === "anonymous" ? null : session(who));
  const request = new NextRequest("http://localhost:3000/api/x", {
    method,
    headers: { host: "localhost:3000", cookie: `${CSRF_COOKIE}=tok`, [CSRF_HEADER]: "tok" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return (await handler(request, { params: Promise.resolve(params) })).status;
}

const validBook = { title: "T", isbn: "9780451524935", authorIds: [1], categoryId: 1, language: "en", totalCopies: 1 };
const ids = { id: "7" };

interface Case {
  name: string;
  handler: Handler;
  method: string;
  params?: Record<string, string>;
  body?: unknown;
  allowed: Who[];
}
const PUBLIC: Who[] = ["anonymous", UserRole.MEMBER, UserRole.LIBRARIAN, UserRole.ADMIN];
const STAFF: Who[] = [UserRole.LIBRARIAN, UserRole.ADMIN];
const ADMIN: Who[] = [UserRole.ADMIN];

const cases: Case[] = [
  { name: "GET /books", handler: bookRoot.GET, method: "GET", allowed: PUBLIC },
  { name: "GET /books/:id", handler: bookOne.GET, method: "GET", params: ids, allowed: PUBLIC },
  { name: "GET /books/:id/related", handler: bookRelated.GET, method: "GET", params: ids, allowed: PUBLIC },
  { name: "GET /books/by-isbn/:isbn", handler: bookIsbn.GET, method: "GET", params: { isbn: "9780451524935" }, allowed: STAFF },
  { name: "POST /books", handler: bookRoot.POST, method: "POST", body: validBook, allowed: STAFF },
  { name: "PATCH /books/:id", handler: bookOne.PATCH, method: "PATCH", params: ids, body: { title: "x" }, allowed: STAFF },
  { name: "POST /books/:id/archive", handler: bookArchive.POST, method: "POST", params: ids, allowed: STAFF },
  { name: "POST /books/:id/unarchive", handler: bookUnarchive.POST, method: "POST", params: ids, allowed: STAFF },
  { name: "GET /authors", handler: authorRoot.GET, method: "GET", allowed: STAFF },
  { name: "POST /authors", handler: authorRoot.POST, method: "POST", body: { name: "A" }, allowed: STAFF },
  { name: "GET /authors/:id", handler: authorOne.GET, method: "GET", params: ids, allowed: STAFF },
  { name: "PATCH /authors/:id", handler: authorOne.PATCH, method: "PATCH", params: ids, body: { name: "A" }, allowed: STAFF },
  { name: "GET /categories", handler: categoryRoot.GET, method: "GET", allowed: PUBLIC },
  { name: "POST /categories", handler: categoryRoot.POST, method: "POST", body: { name: "C" }, allowed: ADMIN },
  { name: "PATCH /categories/:id", handler: categoryOne.PATCH, method: "PATCH", params: ids, body: { name: "C" }, allowed: ADMIN },
  { name: "DELETE /categories/:id", handler: categoryOne.DELETE, method: "DELETE", params: ids, allowed: ADMIN },
];

beforeEach(() => mocks.resolveSession.mockReset());

describe("catalogue route access", () => {
  const everyone: Who[] = ["anonymous", UserRole.MEMBER, UserRole.LIBRARIAN, UserRole.ADMIN];
  for (const c of cases) {
    it(`${c.name}: allowed for ${c.allowed.join(", ")} only`, async () => {
      for (const who of everyone) {
        const status = await call(c.handler, c.method, who, c.params, c.body);
        if (c.allowed.includes(who)) expect([200, 201, 204], `${who}`).toContain(status);
        else expect(status, `${who}`).toBe(who === "anonymous" ? 401 : 403);
      }
    });
  }

  it("returns 400 for a non-integer path id and for an invalid book body", async () => {
    expect(await call(bookOne.GET, "GET", "anonymous", { id: "abc" })).toBe(400);
    expect(await call(bookArchive.POST, "POST", UserRole.LIBRARIAN, { id: "1.5" })).toBe(400);
    expect(await call(categoryOne.DELETE, "DELETE", UserRole.ADMIN, { id: "x" })).toBe(400);
    expect(await call(bookRoot.POST, "POST", UserRole.LIBRARIAN, {}, { ...validBook, isbn: "9780451524936" })).toBe(400);
    expect(await call(bookRoot.POST, "POST", UserRole.LIBRARIAN, {}, { ...validBook, authorIds: [] })).toBe(400);
    expect(await call(bookRoot.GET, "GET", "anonymous")).toBe(200);
  });

  it("passes the viewer to the public book routes (null when anonymous)", async () => {
    await call(bookRoot.GET, "GET", "anonymous");
    expect(mocks.books.list).toHaveBeenCalledWith(expect.anything(), null);
    await call(bookOne.GET, "GET", UserRole.LIBRARIAN, ids);
    expect(mocks.books.getById).toHaveBeenCalledWith(7, expect.objectContaining({ role: UserRole.LIBRARIAN }));
  });

  it("returns 204 with no body for a category delete", async () => {
    expect(await call(categoryOne.DELETE, "DELETE", UserRole.ADMIN, ids)).toBe(204);
  });
});
