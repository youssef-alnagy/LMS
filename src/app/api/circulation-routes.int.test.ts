import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@/features/users/server/user.entity";
import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/auth/session-cookie";
import { createBook, createLibrarian, createMember, seedPolicy } from "../../../test/circulation";
import { resetDatabase } from "../../../test/db";

/** Real routes + real services + database; only the session and the mailer are replaced. */
const mocks = vi.hoisted(() => ({ resolveSession: vi.fn(), sendEmail: vi.fn(async () => true) }));
vi.mock("@/lib/auth/current-user", () => ({ resolveSession: mocks.resolveSession }));
vi.mock("@/lib/auth/session", async () => ({
  ...(await vi.importActual<object>("@/lib/auth/session-cookie")),
  refreshSession: vi.fn(),
}));
vi.mock("@/lib/email/mailer", () => ({ sendEmail: mocks.sendEmail }));

import * as loanRoot from "./loans/route";
import * as loanOne from "./loans/[id]/route";
import * as loanReturn from "./loans/[id]/return/route";
import * as loanRenew from "./loans/[id]/renew/route";
import * as reservationRoot from "./reservations/route";
import * as reservationCancel from "./reservations/[id]/cancel/route";
import * as myLoans from "./me/loans/route";
import * as memberLoans from "./members/[id]/loans/route";
import * as staffMember from "./members/[id]/reservations/route";

type Handler = (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<Response>;

let librarian: User;
let alice: User;
let bob: User;

function as(user: User | null) {
  mocks.resolveSession.mockResolvedValue(
    user
      ? {
          user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role, preferredLanguage: user.preferredLanguage },
          claims: { userId: user.id, role: user.role, issuedAt: Math.floor(Date.now() / 1000) },
        }
      : null,
  );
}

async function call(handler: Handler, method: string, params: Record<string, string> = {}, body?: unknown, search = "") {
  const request = new NextRequest(`http://localhost:3000/api/x${search}`, {
    method,
    headers: { host: "localhost:3000", cookie: `${CSRF_COOKIE}=tok`, [CSRF_HEADER]: "tok", "accept-language": "en" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const response = await handler(request, { params: Promise.resolve(params) });
  const text = await response.text();
  return { status: response.status, json: text ? (JSON.parse(text) as Record<string, unknown>) : null };
}

beforeEach(async () => {
  await resetDatabase();
  mocks.sendEmail.mockClear();
  await seedPolicy({ maxActiveLoans: 1 });
  librarian = await createLibrarian({ email: "lib@test.local" });
  alice = await createMember({ email: "alice@test.local", fullName: "Alice" });
  bob = await createMember({ email: "bob@test.local", fullName: "Bob" });
});

describe("circulation routes (real services)", () => {
  it("issue → renew → return flow with wire-format responses and interpolated 409 messages", async () => {
    const book = await createBook({ copies: 2 });
    const second = await createBook();
    as(librarian);
    const issued = await call(loanRoot.POST, "POST", {}, { memberId: alice.id, isbn: book.isbn });
    expect(issued.status).toBe(201);
    expect(issued.json).toMatchObject({ status: "ACTIVE", renewalCount: 0, isOverdue: false, member: { id: alice.id } });

    const refused = await call(loanRoot.POST, "POST", {}, { memberId: alice.id, bookId: second.id });
    expect(refused.status).toBe(409);
    expect(refused.json).toMatchObject({ statusCode: 409, error: "LOAN_LIMIT_REACHED", details: { max: 1 } });
    expect(refused.json?.message).toContain("(1)");

    as(alice);
    const renewed = await call(loanRenew.POST, "POST", { id: String(issued.json?.id) });
    expect(renewed.status).toBe(200);
    expect(renewed.json?.renewalCount).toBe(1);
    expect((await call(myLoans.GET, "GET")).json).toMatchObject({ total: 1, page: 1, totalPages: 1 });

    as(librarian);
    const returned = await call(loanReturn.POST, "POST", { id: String(issued.json?.id) });
    expect(returned.status).toBe(200);
    expect(returned.json).toMatchObject({ loan: { status: "RETURNED" }, fine: null, heldForReservation: null });
    expect((await call(loanReturn.POST, "POST", { id: String(issued.json?.id) })).json?.error).toBe("LOAN_NOT_ACTIVE");
    expect((await call(memberLoans.GET, "GET", { id: String(alice.id) }, undefined, "?scope=history")).json?.total).toBe(1);
    expect((await call(memberLoans.GET, "GET", { id: String(librarian.id) })).status).toBe(404);
  });

  it("a member renewing or reading someone else's loan gets 404", async () => {
    const book = await createBook({ copies: 2 });
    as(librarian);
    const loan = await call(loanRoot.POST, "POST", {}, { memberId: bob.id, bookId: book.id });
    as(alice);
    expect((await call(loanRenew.POST, "POST", { id: String(loan.json?.id) })).status).toBe(404);
    const read = await call(loanOne.GET, "GET", { id: String(loan.json?.id) });
    expect(read.status).toBe(404);
    expect(read.json?.error).toBe("LOAN_NOT_FOUND");
    as(bob);
    expect((await call(loanOne.GET, "GET", { id: String(loan.json?.id) })).status).toBe(200);
  });

  it("reservations: staff need memberId (400), member cannot reserve for others (403), staff cannot cancel (403)", async () => {
    const book = await createBook({ copies: 1 });
    as(librarian);
    await call(loanRoot.POST, "POST", {}, { memberId: alice.id, bookId: book.id });

    expect((await call(reservationRoot.POST, "POST", {}, { bookId: book.id })).json).toMatchObject({
      statusCode: 400,
      error: "MEMBER_ID_REQUIRED",
    });
    as(bob);
    expect((await call(reservationRoot.POST, "POST", {}, { bookId: book.id, memberId: alice.id })).status).toBe(403);
    const created = await call(reservationRoot.POST, "POST", {}, { bookId: book.id });
    expect(created.status).toBe(201);
    expect(created.json).toMatchObject({ status: "PENDING", queuePosition: 1 });
    expect((await call(reservationRoot.POST, "POST", {}, { bookId: book.id })).json?.error).toBe("ALREADY_RESERVED");

    as(librarian);
    expect((await call(reservationCancel.POST, "POST", { id: String(created.json?.id) })).status).toBe(403);
    expect((await call(staffMember.GET, "GET", { id: String(bob.id) })).json).toMatchObject({ total: 1 });

    as(alice);
    expect((await call(reservationCancel.POST, "POST", { id: String(created.json?.id) })).status).toBe(404);
    as(bob);
    expect((await call(reservationCancel.POST, "POST", { id: String(created.json?.id) })).json).toMatchObject({ status: "CANCELLED" });
    expect((await call(reservationCancel.POST, "POST", { id: String(created.json?.id) })).json?.error).toBe("RESERVATION_NOT_CANCELLABLE");
  });

  it("anonymous callers get 401", async () => {
    as(null);
    expect((await call(loanRoot.GET, "GET")).status).toBe(401);
    expect((await call(loanOne.GET, "GET", { id: "1" })).status).toBe(401);
  });
});
