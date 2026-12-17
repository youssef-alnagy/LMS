/** Shared by the circulation seeders (loans, fines, reservations, derived rows). */
import type { EntityManager } from "typeorm";
import { Book } from "@/features/books/server/book.entity";
import type { PolicySettings } from "@/features/policies/server/policy-settings.entity";
import { User } from "@/features/users/server/user.entity";
import { addDays } from "@/lib/dates";

export interface CirculationContext {
  manager: EntityManager;
  today: string;
  policy: PolicySettings;
  user(email: string): Promise<User>;
  book(isbn: string): Promise<Book>;
  /** Every book looked up so far. */
  books(): Book[];
}

/** Looks users up by email and books by ISBN once per seed run. */
export function circulationContext(
  manager: EntityManager,
  today: string,
  policy: PolicySettings,
): CirculationContext {
  const users = new Map<string, User>();
  const books = new Map<string, Book>();
  return {
    manager,
    today,
    policy,
    async user(email) {
      const row = users.get(email) ?? (await manager.getRepository(User).findOneBy({ email }));
      if (!row) throw new Error(`Demo seed: user ${email} not found`);
      users.set(email, row);
      return row;
    },
    async book(isbn) {
      const row = books.get(isbn) ?? (await manager.getRepository(Book).findOneBy({ isbn }));
      if (!row) throw new Error(`Demo seed: book ${isbn} not found`);
      books.set(isbn, row);
      return row;
    },
    books: () => [...books.values()],
  };
}

/** The library date `days` before today. */
export function daysAgo(ctx: CirculationContext, days: number): string {
  return addDays(ctx.today, -days);
}

/**
 * Approximate instant of `hour`:00 on a library calendar date (the timezone offset is ignored), never
 * later than now, so nothing dated today is in the future.
 */
export function at(date: string, hour: number): Date {
  const instant = new Date(`${date}T${String(hour).padStart(2, "0")}:00:00Z`);
  const now = new Date();
  return instant > now ? now : instant;
}

/** A hold offered at `heldAt` expires reservationHoldDays later. */
export function holdExpiry(ctx: CirculationContext, heldAt: Date): Date {
  return new Date(heldAt.getTime() + ctx.policy.reservationHoldDays * 86_400_000);
}
