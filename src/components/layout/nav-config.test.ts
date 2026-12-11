import { describe, expect, it } from "vitest";
import { UserRole } from "@/enums";
import { isNavAction, isNavItemActive, navFooterFor, navFor, type NavLinkItem } from "./nav-config";

const mainHrefs = (role: UserRole) =>
  navFor(role).flatMap((section) =>
    section.items.flatMap((item) => (isNavAction(item) ? [] : [item.href])),
  );
const footerHrefs = (role: UserRole) => navFooterFor(role).map((item) => item.href);
const allHrefs = (role: UserRole) => [...mainHrefs(role), ...footerHrefs(role)];
const actions = (role: UserRole) =>
  navFor(role).flatMap((section) =>
    section.items.flatMap((item) => (isNavAction(item) ? [item.action] : [])),
  );
const sectionIds = (role: UserRole) => navFor(role).map((section) => section.id);

describe("navFor / navFooterFor", () => {
  it("gives a member no staff, admin or dialog entries; Catalogue stays in the main section, Profile in the footer", () => {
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
    expect(actions(UserRole.MEMBER)).toEqual([]);
    expect(
      allHrefs(UserRole.MEMBER).some(
        (href) => href.startsWith("/staff") || href.startsWith("/admin"),
      ),
    ).toBe(false);
  });

  it("gives a librarian the staff links, Issue/Return as dialog actions, and Catalogue + Profile in the footer", () => {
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
    expect(actions(UserRole.LIBRARIAN)).toEqual(["issue", "return"]);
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
    expect(actions(UserRole.ADMIN)).toEqual(["issue", "return"]);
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

  it("has unique entries per role across the main sections and the footer", () => {
    for (const role of Object.values(UserRole)) {
      const list = allHrefs(role);
      expect(new Set(list).size).toBe(list.length);
    }
  });
});

describe("isNavItemActive", () => {
  const items = navFor(UserRole.MEMBER)
    .flatMap((section) => section.items)
    .filter((item): item is NavLinkItem => !isNavAction(item));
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
