/**
 * Demo circulation in one transaction, written only into a database that has no loans yet, so
 * re-running never duplicates anything and loans made in the app are never touched. Dates are
 * relative to the library's today. Every check runs before the first write; then rows are written
 * parents first: the demo users and catalogue are dated at the start of the demo history, then
 * loans, fines, reservations, available copies, notifications and audit entries.
 */
import { type DataSource, type EntityManager, In, MoreThan } from "typeorm";
import { Author } from "@/features/authors/server/author.entity";
import { Book } from "@/features/books/server/book.entity";
import { Category } from "@/features/categories/server/category.entity";
import { Loan } from "@/features/loans/server/loan.entity";
import { PolicySettings } from "@/features/policies/server/policy-settings.entity";
import { User } from "@/features/users/server/user.entity";
import { libraryToday } from "@/lib/clock";
import { env } from "@/lib/config/env";
import { AUTHORS, BOOKS, CATEGORIES, DEMO_HISTORY_DAYS, USERS } from "./data";
import {
  insertAudit,
  insertNotifications,
  planAvailableCopies,
  updateAvailableCopies,
} from "./derived";
import { insertFines } from "./fines";
import { at, circulationContext, daysAgo } from "./helpers";
import { insertLoans, planLoans } from "./loans";
import { insertReservations, planReservations } from "./reservations";

/** Moves the demo users and catalogue to the start of the history, so they predate every loan. */
async function backdateDemoRows(manager: EntityManager, start: Date, adminEmail: string) {
  const later = { createdAt: MoreThan(start) };
  const emails = [adminEmail, ...USERS.map((u) => u.email)];
  await manager.getRepository(User).update({ email: In(emails), ...later }, { createdAt: start });
  const categories = In(CATEGORIES.map((c) => c.name));
  await manager
    .getRepository(Category)
    .update({ name: categories, ...later }, { createdAt: start });
  const authors = In(Object.values(AUTHORS).map((a) => a.name));
  await manager.getRepository(Author).update({ name: authors, ...later }, { createdAt: start });
  const isbns = In(BOOKS.map((b) => b.isbn));
  await manager.getRepository(Book).update({ isbn: isbns, ...later }, { createdAt: start });
}

export async function seedCirculation(dataSource: DataSource): Promise<void> {
  await dataSource.transaction(async (manager) => {
    if ((await manager.getRepository(Loan).count()) > 0) {
      console.log("Demo circulation skipped: the database already has loans.");
      return;
    }
    const policy = await manager.getRepository(PolicySettings).findOneByOrFail({ id: 1 });
    const ctx = circulationContext(manager, libraryToday(), policy);
    const adminEmail = env.seed.adminEmail.trim().toLowerCase();
    const admin = await ctx.user(adminEmail);
    const historyStart = daysAgo(ctx, DEMO_HISTORY_DAYS);

    const loans = await planLoans(ctx);
    const reservations = await planReservations(ctx, loans);
    const available = planAvailableCopies(ctx, loans, reservations);

    await backdateDemoRows(manager, at(historyStart, 8), adminEmail);
    const loanIds = await insertLoans(ctx, loans);
    const fineIds = await insertFines(ctx, loans, loanIds, admin);
    const reservationIds = await insertReservations(ctx, reservations, loanIds);
    await updateAvailableCopies(ctx, available);
    const notifications = await insertNotifications(ctx, loans, reservations);
    const audit = await insertAudit(ctx, {
      loans,
      loanIds,
      fineIds,
      reservations,
      reservationIds,
      admin,
      historyStart,
    });

    console.log(
      `Demo circulation: ${loans.length} loans, ${fineIds.size} fines, ` +
        `${reservations.length} reservations, ${notifications} notifications, ${audit} audit entries.`,
    );
  });
}
