import {
  BookCopy,
  BookOpen,
  Bell,
  CalendarClock,
  FolderTree,
  History,
  LayoutDashboard,
  Library,
  Receipt,
  ScrollText,
  Settings2,
  UserCircle,
  Users,
  UserCog,
  BarChart3,
  BookDown,
  BookUp,
  PenLine,
  type LucideIcon,
} from "lucide-react";
import { UserRole } from "@/enums";

export type NavSectionId =
  "main" | "circulation" | "catalogue" | "people" | "administration" | "account";

/** Staff circulation dialogs a navigation entry can open (see `CirculationDialogsProvider`). */
export type NavAction = "issue" | "return";

export interface NavLinkItem {
  kind?: "link";
  /** Key under the `nav` message namespace. */
  labelKey: string;
  /** Locale-less path (the i18n `Link` adds the locale). */
  href: string;
  icon: LucideIcon;
  /** Active only on the exact path (dashboards and the public home); otherwise prefix match. */
  exact?: boolean;
}

/** An entry that opens a dialog instead of navigating (Issue book, Return book). */
export interface NavActionItem {
  kind: "action";
  action: NavAction;
  labelKey: string;
  icon: LucideIcon;
}

export type NavItem = NavLinkItem | NavActionItem;

export function isNavAction(item: NavItem): item is NavActionItem {
  return item.kind === "action";
}

export interface NavSection {
  id: NavSectionId;
  /** Key under `nav.sections`. */
  labelKey: NavSectionId;
  items: readonly NavItem[];
}

const catalogue: NavLinkItem = { labelKey: "catalogue", href: "/", icon: BookOpen, exact: true };
const profile: NavLinkItem = { labelKey: "profile", href: "/profile", icon: UserCircle };

const memberNav: readonly NavSection[] = [
  {
    id: "main",
    labelKey: "main",
    items: [
      { labelKey: "myDashboard", href: "/my", icon: LayoutDashboard, exact: true },
      catalogue,
    ],
  },
  {
    id: "account",
    labelKey: "account",
    items: [
      { labelKey: "myLoans", href: "/my/loans", icon: BookCopy },
      { labelKey: "myReservations", href: "/my/reservations", icon: CalendarClock },
      { labelKey: "myFines", href: "/my/fines", icon: Receipt },
      { labelKey: "notifications", href: "/my/notifications", icon: Bell },
    ],
  },
];

const librarianNav: readonly NavSection[] = [
  {
    id: "main",
    labelKey: "main",
    items: [{ labelKey: "staffDashboard", href: "/staff", icon: LayoutDashboard, exact: true }],
  },
  {
    id: "circulation",
    labelKey: "circulation",
    items: [
      { kind: "action", action: "issue", labelKey: "issue", icon: BookUp },
      { kind: "action", action: "return", labelKey: "return", icon: BookDown },
      { labelKey: "loans", href: "/staff/loans", icon: History },
      { labelKey: "reservations", href: "/staff/reservations", icon: CalendarClock },
      { labelKey: "fines", href: "/staff/fines", icon: Receipt },
    ],
  },
  {
    id: "catalogue",
    labelKey: "catalogue",
    items: [
      { labelKey: "books", href: "/staff/books", icon: Library },
      { labelKey: "authors", href: "/staff/authors", icon: PenLine },
    ],
  },
  {
    id: "people",
    labelKey: "people",
    items: [{ labelKey: "members", href: "/staff/members", icon: Users }],
  },
];

const adminSection: NavSection = {
  id: "administration",
  labelKey: "administration",
  items: [
    { labelKey: "users", href: "/admin/users", icon: UserCog },
    { labelKey: "categories", href: "/admin/categories", icon: FolderTree },
    { labelKey: "policies", href: "/admin/policies", icon: Settings2 },
    { labelKey: "reports", href: "/admin/reports", icon: BarChart3 },
    { labelKey: "auditLog", href: "/admin/audit-log", icon: ScrollText },
  ],
};

// Admin inherits every Librarian item; the Administration section comes last.
const adminNav: readonly NavSection[] = [...librarianNav, adminSection];

// Secondary and personal destinations pinned to the bottom of the sidebar.
const memberFooter: readonly NavLinkItem[] = [profile];
const staffFooter: readonly NavLinkItem[] = [catalogue, profile];

/** Navigation sections for a role. Display only: the server still authorises every page and request. */
export function navFor(role: UserRole): readonly NavSection[] {
  switch (role) {
    case UserRole.ADMIN:
      return adminNav;
    case UserRole.LIBRARIAN:
      return librarianNav;
    default:
      return memberNav;
  }
}

/** Footer navigation for a role: Catalogue (staff only; members have it in the main section) and Profile. */
export function navFooterFor(role: UserRole): readonly NavLinkItem[] {
  return role === UserRole.ADMIN || role === UserRole.LIBRARIAN ? staffFooter : memberFooter;
}

/** True when `pathname` (locale-less) belongs to the nav item. */
export function isNavItemActive(item: NavLinkItem, pathname: string): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
