/** Row shapes of the demo data files in seeds/data. */
import type { FineStatus, Language, ReservationStatus, UserRole, UserStatus } from "@/enums";
import type { BookLanguage } from "@/constants/book-languages";
import type authorsJson from "../data/03-authors.json";

export interface DemoUser {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  status: UserStatus;
  language: Language;
  phone: string | null;
}

export interface DemoCategory {
  name: string;
  description: string;
}

export interface DemoAuthor {
  name: string;
  biography: string | null;
  achievements: string | null;
  nationality: string | null;
  birthYear: number | null;
  deathYear: number | null;
}

/** The short id a book uses to name its author (the keys of 03-authors.json). */
export type AuthorKey = keyof typeof authorsJson;

export interface DemoBook {
  isbn: string;
  title: string;
  authors: AuthorKey[];
  category: string;
  language: BookLanguage;
  year: number;
  publisher: string;
  copies: number;
  description: string;
  coverUrl?: string | null;
  /** The ISBN an earlier demo seed used for this book; the row is found by it and corrected. */
  previousIsbn?: string;
}

export interface DemoLoan {
  key: string;
  isbn: string;
  member: string;
  issuedBy: string;
  issuedDaysAgo: number;
  renewals?: number;
  /** Left out for a loan that is still out (ACTIVE, or OVERDUE once past its due date). */
  returnedDaysAgo?: number;
}

/** How a late return's fine was settled; a fine is paid or waived the day after the return. */
export interface DemoFine {
  loan: string;
  status: FineStatus;
  /** PAID only: the staff member who took the payment. */
  collectedBy?: string;
  /** WAIVED only. */
  reason?: string;
}

export interface DemoReservation {
  key: string;
  isbn: string;
  member: string;
  reservedDaysAgo: number;
  status: ReservationStatus;
  /** READY: the day the copy was held. EXPIRED: the day the hold was offered. */
  heldDaysAgo?: number;
  /** FULFILLED: the loan the hold became. */
  loanKey?: string;
}
