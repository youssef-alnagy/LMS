import { expect, test } from "../fixtures";
import { rawKeysOnPage, watchErrors } from "../helpers/ui";

/**
 * Walks every main page per role (guest, member, librarian, admin) in the project's language
 * (`en` and `ar`): the document direction and language are right, nothing renders as a raw
 * message key, the browser logs no errors and the page does not scroll sideways.
 */
const PAGES: Record<"guest" | "member1" | "librarian" | "admin", string[]> = {
  guest: ["/", "/books/1", "/login", "/register", "/forgot-password", "/reset-password"],
  member1: ["/", "/books/1", "/my", "/my/loans", "/my/reservations", "/my/fines", "/my/notifications", "/profile"],
  librarian: [
    "/staff",
    "/staff/loans",
    "/staff/reservations",
    "/staff/fines",
    "/staff/books",
    "/staff/books/new",
    "/staff/books/1/edit",
    "/staff/authors",
    "/staff/authors/new",
    "/staff/authors/1",
    "/staff/authors/1/edit",
    "/staff/members",
    "/staff/members/new",
    "/staff/members/3",
    "/staff/members/3/edit",
    "/profile",
  ],
  admin: [
    "/staff",
    "/admin/users",
    "/admin/users/new",
    "/admin/users/3",
    "/admin/categories",
    "/admin/categories/new",
    "/admin/categories/1",
    "/admin/categories/1/edit",
    "/admin/policies",
    "/admin/reports",
    "/admin/audit-log",
    "/profile",
  ],
};

for (const role of ["guest", "member1", "librarian", "admin"] as const) {
  test(`every ${role} page renders in this language without errors`, async ({ page: guestPage, pageAs, lng, url }) => {
    const page = role === "guest" ? guestPage : await pageAs(role);
    const errors = watchErrors(page);
    for (const route of PAGES[role]) {
      const response = await page.goto(url(route));
      expect(response?.status(), route).toBeLessThan(400);
      await expect(page.locator("html"), route).toHaveAttribute("lang", lng);
      await expect(page.locator("html"), route).toHaveAttribute("dir", lng === "ar" ? "rtl" : "ltr");
      await expect(page.getByRole("heading", { level: 1 }).first(), route).toBeVisible();
      await page.waitForLoadState("networkidle");
      expect(await rawKeysOnPage(page), `raw message keys on ${route}`).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `horizontal overflow on ${route}`).toBeLessThanOrEqual(1);
    }
    expect(errors.errors).toEqual([]);
  });
}

test("identifiers keep Latin digits in every language (ISBN, member ID)", async ({ page, pageAs, url }) => {
  await page.goto(url("/books/1"));
  await expect(page.getByText(/^9780132350884$/)).toBeVisible();
  const staff = await pageAs("librarian");
  await staff.goto(url("/staff/members"));
  await expect(staff.getByRole("cell", { name: /^\d+$/ }).first()).toBeVisible();
});
