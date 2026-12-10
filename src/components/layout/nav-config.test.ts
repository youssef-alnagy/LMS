import { describe, expect, it } from "vitest";
import { UserRole } from "@/enums";
import { isNavItemActive, navFor } from "./nav-config";

const hrefs = (role: UserRole) => navFor(role).flatMap((section) => section.items.map((item) => item.href));

describe("navFor", () => {
  it("gives a member no staff or admin links", () => {
    const list = hrefs(UserRole.MEMBER);
    expect(list).toEqual(expect.arrayContaining(["/", "/my", "/my/loans", "/my/reservations", "/my/fines", "/my/notifications", "/profile"]));
    expect(list.some((href) => href.startsWith("/staff") || href.startsWith("/admin"))).toBe(false);
  });

  it("gives a librarian the staff links but no admin links", () => {
    const list = hrefs(UserRole.LIBRARIAN);
    expect(list).toEqual(expect.arrayContaining(["/staff", "/staff/issue", "/staff/return", "/staff/books", "/staff/members", "/profile"]));
    expect(list.some((href) => href.startsWith("/admin") || href.startsWith("/my"))).toBe(false);
  });

  it("gives an admin every librarian link plus Administration", () => {
    const admin = hrefs(UserRole.ADMIN);
    for (const href of hrefs(UserRole.LIBRARIAN)) expect(admin).toContain(href);
    expect(admin).toEqual(
      expect.arrayContaining(["/admin/users", "/admin/categories", "/admin/policies", "/admin/reports", "/admin/audit-log"]),
    );
  });

  it("has unique hrefs per role", () => {
    for (const role of Object.values(UserRole)) {
      const list = hrefs(role);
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
