import { Client } from "pg";
import { E2E_DATABASE_URL } from "../env";

/** Runs one statement against the e2e database (never the demo one: see reset-db.ts). */
export async function sql(text: string, values: unknown[] = []): Promise<void> {
  if (!new URL(E2E_DATABASE_URL).pathname.endsWith("_e2e")) throw new Error("e2e DB name must end with _e2e");
  const client = new Client({ connectionString: E2E_DATABASE_URL });
  await client.connect();
  try {
    await client.query(text, values);
  } finally {
    await client.end();
  }
}

/**
 * Makes a loan overdue by `daysLate` days (the app has no clock to move). Mirrors what time
 * passing would do: issue and due dates shift into the past, due date stays after issue date.
 */
export async function backdateLoan(loanId: number, daysLate: number): Promise<void> {
  const today = "(now() AT TIME ZONE 'Africa/Cairo')::date";
  await sql(
    `UPDATE loans SET issue_date = ${today} - ($2::int + 14), due_date = ${today} - $2::int WHERE id = $1`,
    [loanId, daysLate],
  );
}
