import { expect, test } from "../fixtures";
import { createBook, createMember } from "../helpers/data";

/** Server-side authorization (FR-05, NFR-05): pages redirect, APIs answer 401/403. */
test.describe("authorization", () => {
  for (const route of ["/my", "/my/loans", "/staff", "/staff/members", "/admin", "/admin/users", "/profile"]) {
    test(`guest is redirected to the login page from ${route}`, async ({ page, url }) => {
      await page.goto(url(route));
      await expect(page).toHaveURL(/\/login\?next=/);
    });
  }

  test("guest APIs: public catalogue is open, everything else is 401", async ({ request }) => {
    expect((await request.get("/api/books")).status()).toBe(200);
    expect((await request.get("/api/categories")).status()).toBe(200);
    for (const path of ["/api/members", "/api/loans", "/api/users", "/api/me/loans", "/api/policies", "/api/audit-logs", "/api/authors"]) {
      expect((await request.get(path)).status(), path).toBe(401);
    }
  });

  test("member cannot open staff or admin pages (redirected to the member home)", async ({ pageAs, url }) => {
    const page = await pageAs("member1");
    for (const route of ["/staff", "/staff/members", "/admin", "/admin/policies", "/admin/audit-log"]) {
      await page.goto(url(route));
      await expect(page, route).toHaveURL(/\/(ar|en)\/my$/);
    }
  });

  test("librarian is blocked from every admin-only page", async ({ pageAs, url }) => {
    const page = await pageAs("librarian");
    for (const route of ["/admin", "/admin/users", "/admin/categories", "/admin/policies", "/admin/reports", "/admin/audit-log"]) {
      await page.goto(url(route));
      await expect(page, route).toHaveURL(/\/(ar|en)\/staff$/);
    }
  });

  test("admin can open staff and admin pages", async ({ pageAs, url, t }) => {
    const page = await pageAs("admin");
    await page.goto(url("/admin/users"));
    await expect(page.getByRole("heading", { level: 1, name: t("nav.users") })).toBeVisible();
    await page.goto(url("/staff/members"));
    await expect(page).toHaveURL(/\/staff\/members$/);
  });

  test("member APIs: staff endpoints answer 403, own data is allowed", async ({ apiAs }) => {
    const member = await apiAs("member1");
    for (const path of ["/api/members", "/api/loans", "/api/fines", "/api/users", "/api/policies", "/api/audit-logs", "/api/reports/loans", "/api/reservations", "/api/authors", "/api/dashboard/staff"]) {
      expect((await member.get(path)).status, path).toBe(403);
    }
    expect((await member.post("/api/loans", { memberId: 3, isbn: "9780132350884" })).status).toBe(403);
    expect((await member.get("/api/me/loans")).status).toBe(200);
    expect((await member.get("/api/me/fines")).status).toBe(200);
    expect((await member.get("/api/dashboard/member")).status).toBe(200);
  });

  test("librarian APIs: admin-only endpoints answer 403", async ({ apiAs }) => {
    const librarian = await apiAs("librarian");
    for (const path of ["/api/users", "/api/audit-logs", "/api/reports/loans", "/api/reports/most-borrowed"]) {
      expect((await librarian.get(path)).status, path).toBe(403);
    }
    expect((await librarian.post("/api/categories", { name: "Nope" })).status).toBe(403);
    expect((await librarian.put("/api/policies", {})).status).toBe(403);
    expect((await librarian.post("/api/admin/jobs/run")).status).toBe(403);
    expect((await librarian.get("/api/policies")).status).toBe(200);
  });

  test("only an admin can waive a fine; a member cannot pay one", async ({ apiAs }) => {
    const librarian = await apiAs("librarian");
    expect((await librarian.post("/api/fines/1/waive", { reason: "no" })).status).toBe(403);
    expect((await (await apiAs("member1")).post("/api/fines/1/pay")).status).toBe(403);
  });

  test("a member cannot read or renew another member's loan", async ({ apiAs }) => {
    const librarian = await apiAs("librarian");
    const owner = await createMember(librarian);
    const book = await createBook(librarian);
    const loan = await librarian.ok(librarian.post<{ id: number }>("/api/loans", { memberId: owner.id, bookId: book.id }));
    const other = await apiAs("member2");
    expect((await other.get(`/api/loans/${loan.id}`)).status).toBe(404);
    expect((await other.post(`/api/loans/${loan.id}/renew`)).status).toBe(404);
  });

  test("state-changing requests without a CSRF token are rejected", async ({ playwright, baseURL }) => {
    const ctx = await playwright.request.newContext({ baseURL });
    await ctx.post("/api/auth/login", { data: { email: "librarian@library.local", password: "Librarian123" } });
    const res = await ctx.post("/api/books/1/archive");
    expect(res.status()).toBe(403);
    await ctx.dispose();
  });
});
