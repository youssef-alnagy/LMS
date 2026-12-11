// Generated from the per-feature message files: one import per locale and file.
// Server code (request config, API/email translator) and tests use it; client components
// receive only the files their route declares, through <IntlScope>.

import enCommon from "./en/common.json";
import enErrors from "./en/errors.json";
import enAuth from "./en/auth.json";
import enEmails from "./en/emails.json";
import enProfile from "./en/profile.json";
import enBooks from "./en/books.json";
import enAuthors from "./en/authors.json";
import enCategories from "./en/categories.json";
import enMembers from "./en/members.json";
import enUsers from "./en/users.json";
import enNotifications from "./en/notifications.json";
import enCirculation from "./en/circulation.json";
import enLoans from "./en/loans.json";
import enReservations from "./en/reservations.json";
import enFines from "./en/fines.json";
import enMaintenance from "./en/maintenance.json";
import enReports from "./en/reports.json";
import enPolicies from "./en/policies.json";
import enAuditLog from "./en/audit-log.json";
import enDashboard from "./en/dashboard.json";
import arCommon from "./ar/common.json";
import arErrors from "./ar/errors.json";
import arAuth from "./ar/auth.json";
import arEmails from "./ar/emails.json";
import arProfile from "./ar/profile.json";
import arBooks from "./ar/books.json";
import arAuthors from "./ar/authors.json";
import arCategories from "./ar/categories.json";
import arMembers from "./ar/members.json";
import arUsers from "./ar/users.json";
import arNotifications from "./ar/notifications.json";
import arCirculation from "./ar/circulation.json";
import arLoans from "./ar/loans.json";
import arReservations from "./ar/reservations.json";
import arFines from "./ar/fines.json";
import arMaintenance from "./ar/maintenance.json";
import arReports from "./ar/reports.json";
import arPolicies from "./ar/policies.json";
import arAuditLog from "./ar/audit-log.json";
import arDashboard from "./ar/dashboard.json";

export const MESSAGE_FILES = ["common", "errors", "auth", "emails", "profile", "books", "authors", "categories", "members", "users", "notifications", "circulation", "loans", "reservations", "fines", "maintenance", "reports", "policies", "audit-log", "dashboard"] as const;
export type MessageFile = (typeof MESSAGE_FILES)[number];

export const catalogFiles = {
  en: {
    common: enCommon,
    errors: enErrors,
    auth: enAuth,
    emails: enEmails,
    profile: enProfile,
    books: enBooks,
    authors: enAuthors,
    categories: enCategories,
    members: enMembers,
    users: enUsers,
    notifications: enNotifications,
    circulation: enCirculation,
    loans: enLoans,
    reservations: enReservations,
    fines: enFines,
    maintenance: enMaintenance,
    reports: enReports,
    policies: enPolicies,
    "audit-log": enAuditLog,
    dashboard: enDashboard,
  },
  ar: {
    common: arCommon,
    errors: arErrors,
    auth: arAuth,
    emails: arEmails,
    profile: arProfile,
    books: arBooks,
    authors: arAuthors,
    categories: arCategories,
    members: arMembers,
    users: arUsers,
    notifications: arNotifications,
    circulation: arCirculation,
    loans: arLoans,
    reservations: arReservations,
    fines: arFines,
    maintenance: arMaintenance,
    reports: arReports,
    policies: arPolicies,
    "audit-log": arAuditLog,
    dashboard: arDashboard,
  },
} as const;
