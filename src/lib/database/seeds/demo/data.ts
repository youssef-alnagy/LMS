/** Loads the demo data files in seeds/data (one JSON file per table, numbered in seeding order). */
import usersJson from "../data/01-users.json";
import categoriesJson from "../data/02-categories.json";
import authorsJson from "../data/03-authors.json";
import booksJson from "../data/04-books.json";
import loansJson from "../data/05-loans.json";
import finesJson from "../data/06-fines.json";
import reservationsJson from "../data/07-reservations.json";
import type {
  AuthorKey,
  DemoAuthor,
  DemoBook,
  DemoCategory,
  DemoFine,
  DemoLoan,
  DemoReservation,
  DemoUser,
} from "./types";

export const USERS = usersJson as DemoUser[];
export const CATEGORIES: DemoCategory[] = categoriesJson;
export const AUTHORS: Record<AuthorKey, DemoAuthor> = authorsJson;
export const BOOKS = booksJson as DemoBook[];
export const LOANS: DemoLoan[] = loansJson;
export const FINES = finesJson as DemoFine[];
export const RESERVATIONS = reservationsJson as DemoReservation[];

/**
 * The demo history starts this many days before today: the demo users and catalogue are dated then,
 * and every loan and reservation comes after it.
 */
export const DEMO_HISTORY_DAYS = 90;
