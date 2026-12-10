// Usage: npm run db:migration:generate -- <PascalCaseName>
// Generates a migration from entity changes, then reminds you to register it in
// src/lib/database/migrations/index.ts (explicit registry; globs do not survive bundling).
import { execFileSync } from "node:child_process";

const name = process.argv[2];
if (!name || !/^[A-Z][A-Za-z0-9]+$/.test(name)) {
  console.error("Usage: npm run db:migration:generate -- <PascalCaseName>");
  process.exit(1);
}
execFileSync(
  "npx",
  ["tsx", "./node_modules/typeorm/cli.js", "migration:generate", "-d", "src/lib/database/data-source.ts", "-p", `src/lib/database/migrations/${name}`],
  { stdio: "inherit" },
);
console.log("\nNow add the new class to src/lib/database/migrations/index.ts.");
console.log(
  "Review the SQL and REMOVE known drift the generator always emits (D-35): DROP/CREATE of\n" +
    "idx_users_full_name_trgm, idx_books_title_trgm, idx_authors_name_trgm, idx_books_catalogue,\n" +
    "uq_categories_name_ci, policy_settings SET DEFAULT changes, and the book_authors author_id\n" +
    "FK flip from RESTRICT to CASCADE. Keep only the changes you intended.",
);
