import { describe, expect, it } from "vitest";
import { UserRole } from "@/enums";
import { isNavItemActive, navFooterFor, navFor } from "./nav-config";

const mainHrefs = (role: UserRole) =>
  navFor(role).flatMap((section) => section.items.map((item) => item.href));
const footerHrefs = (role: UserRole) => navFooterFor(role).map((item) => item.href);
const allHrefs = (role: UserRole) => [...mainHrefs(role), ...footerHrefs(role)];
const sectionIds = (role: UserRole) => navFor(role).map((section) => section.id);

describe("navFor / navFooterFor", () => {
  it("gives a member no staff or admin entries; Catalogue stays in the main section, Profile in the footer", () => {
    const main = mainHrefs(UserRole.MEMBER);
    expect(main).toEqual(
      expect.arrayContaining([
        "/",
        "/my",
        "/my/loans",
        "/my/reservations",
        "/my/fines",
        "/my/notifications",
      ]),
    );
    expect(main).not.toContain("/profile");
    expect(footerHrefs(UserRole.MEMBER)).toEqual(["/profile"]);
    expect(
      allHrefs(UserRole.MEMBER).some(
        (href) => href.startsWith("/staff") || href.startsWith("/admin"),
      ),
    ).toBe(false);
  });

  it("gives a librarian the staff links (no Issue/Return entries), and Catalogue + Profile in the footer", () => {
    const main = mainHrefs(UserRole.LIBRARIAN);
    expect(main).toEqual(
      expect.arrayContaining([
        "/staff",
        "/staff/loans",
        "/staff/reservations",
        "/staff/fines",
        "/staff/books",
        "/staff/authors",
        "/staff/members",
      ]),
    );
    // The old desk pages are no longer navigation destinations.
    expect(allHrefs(UserRole.LIBRARIAN)).not.toContain("/staff/issue");
    expect(allHrefs(UserRole.LIBRARIAN)).not.toContain("/staff/return");
    // Catalogue left the main sidebar section (Books is the management entry) and moved to the footer.
    expect(main).not.toContain("/");
    expect(main).not.toContain("/profile");
    expect(footerHrefs(UserRole.LIBRARIAN)).toEqual(["/", "/profile"]);
    expect(
      allHrefs(UserRole.LIBRARIAN).some(
        (href) => href.startsWith("/admin") || href.startsWith("/my"),
      ),
    ).toBe(false);
    expect(sectionIds(UserRole.LIBRARIAN)).not.toContain("account");
  });

  it("gives an admin every librarian entry plus Administration, with the same footer", () => {
    const admin = mainHrefs(UserRole.ADMIN);
    for (const href of mainHrefs(UserRole.LIBRARIAN)) expect(admin).toContain(href);
    expect(admin).toEqual(
      expect.arrayContaining([
        "/admin/users",
        "/admin/categories",
        "/admin/policies",
        "/admin/reports",
        "/admin/audit-log",
      ]),
    );
    expect(admin).not.toContain("/");
    expect(footerHrefs(UserRole.ADMIN)).toEqual(["/", "/profile"]);
    expect(sectionIds(UserRole.ADMIN)).not.toContain("account");
    expect(sectionIds(UserRole.ADMIN).at(-1)).toBe("administration");
  });

  it("has no Issue book / Return book entries for any role: circulation opens from the dashboard and member pages", () => {
    for (const role of Object.values(UserRole)) {
      const items = [...navFor(role).flatMap((section) => section.items), ...navFooterFor(role)];
      expect(items.map((item) => item.labelKey)).not.toContain("issue");
      expect(items.map((item) => item.labelKey)).not.toContain("return");
      expect(items.every((item) => typeof item.href === "string")).toBe(true);
    }
  });

  it("has unique entries per role across the main sections and the footer", () => {
    for (const role of Object.values(UserRole)) {
      const list = allHrefs(role);
      expect(new Set(list).size).toBe(list.length);
    }
  });
});

describe("isNavItemActive", () => {
  const items = navFor(UserRole.MEMBER).flatMap((section) => section.items);
  const find = (href: string) => {
    const item = items.find((candidate) => candidate.href === href);
    if (!item) throw new Error(`missing nav item ${href}`);
    return item;
  };
  const dashboard = find("/my");
  const loans = find("/my/loans");

  it("matches exact items only on the exact path", () => {
    expect(isNavItemActive(dashboard, "/my")).toBe(true);
    expect(isNavItemActive(dashboard, "/my/loans")).toBe(false);
  });

  it("matches other items by prefix on segment boundaries", () => {
    expect(isNavItemActive(loans, "/my/loans")).toBe(true);
    expect(isNavItemActive(loans, "/my/loans/12")).toBe(true);
    expect(isNavItemActive(loans, "/my/loans-old")).toBe(false);
  });
});
