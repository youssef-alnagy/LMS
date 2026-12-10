/**
 * Client-safe enums mirroring the PostgreSQL enum types (DATABASE_DESIGN §3).
 * Values are the exact strings stored in the database and sent over the wire.
 */

export const UserRole = { ADMIN: "ADMIN", LIBRARIAN: "LIBRARIAN", MEMBER: "MEMBER" } as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];
/** Admin inherits every Librarian capability (SRS §2.3). */
export const STAFF_ROLES: readonly UserRole[] = [UserRole.LIBRARIAN, UserRole.ADMIN];

export const UserStatus = {
  PENDING: "PENDING",
  ACTIVE: "ACTIVE",
  SUSPENDED: "SUSPENDED",
  DEACTIVATED: "DEACTIVATED",
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

export const Language = { AR: "ar", EN: "en" } as const;
export type Language = (typeof Language)[keyof typeof Language];

export const LoanStatus = { ACTIVE: "ACTIVE", OVERDUE: "OVERDUE", RETURNED: "RETURNED" } as const;
export type LoanStatus = (typeof LoanStatus)[keyof typeof LoanStatus];

export const ReservationStatus = {
  PENDING: "PENDING",
  READY: "READY",
  FULFILLED: "FULFILLED",
  CANCELLED: "CANCELLED",
  EXPIRED: "EXPIRED",
} as const;
export type ReservationStatus = (typeof ReservationStatus)[keyof typeof ReservationStatus];

export const FineStatus = { UNPAID: "UNPAID", PAID: "PAID", WAIVED: "WAIVED" } as const;
export type FineStatus = (typeof FineStatus)[keyof typeof FineStatus];

export const NotificationType = {
  LOAN_ISSUED: "LOAN_ISSUED",
  LOAN_DUE_SOON: "LOAN_DUE_SOON",
  LOAN_OVERDUE: "LOAN_OVERDUE",
  RESERVATION_READY: "RESERVATION_READY",
  FINE_CREATED: "FINE_CREATED",
} as const;
export type NotificationType = (typeof NotificationType)[keyof typeof NotificationType];

export const AuditAction = {
  LOAN_ISSUED: "LOAN_ISSUED",
  LOAN_RETURNED: "LOAN_RETURNED",
  FINE_WAIVED: "FINE_WAIVED",
  ROLE_CHANGED: "ROLE_CHANGED",
  POLICY_CHANGED: "POLICY_CHANGED",
} as const;
export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];

export function enumValues<T extends Record<string, string>>(e: T): [T[keyof T], ...T[keyof T][]] {
  return Object.values(e) as [T[keyof T], ...T[keyof T][]];
}
