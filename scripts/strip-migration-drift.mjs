// Usage: node scripts/strip-migration-drift.mjs <migration-file>
// Removes the statements TypeORM's generator always re-emits for schema objects that are
// managed by hand in migrations (D-35, D-39): trigram/partial/expression indexes, the
// book_authors author FK (RESTRICT in SQL), and numeric policy defaults.
import { readFileSync, writeFileSync } from "node:fs";

const DRIFT = [
  /"idx_users_full_name_trgm"/,
  /"idx_books_title_trgm"/,
  /"idx_authors_name_trgm"/,
  /"idx_books_catalogue"/,
  /"uq_categories_name_ci"/,
  /"uq_reservations_open_per_member"/,
  /"FK_6fb8ac32a0a0bbca076b2cf7c5a"/,
  /ALTER TABLE "policy_settings"\s+ALTER COLUMN "(daily_fine_rate|fine_cap)"\s+SET DEFAULT/,
];

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/strip-migration-drift.mjs <migration-file>");
  process.exit(1);
}
const source = readFileSync(file, "utf8");
let removed = 0;
const output = source.replace(/[ \t]*await queryRunner\.query\(`[\s\S]*?`\);\n/g, (statement) => {
  if (DRIFT.some((pattern) => pattern.test(statement))) {
    removed += 1;
    return "";
  }
  return statement;
});
writeFileSync(file, output);
console.log(`Removed ${removed} known drift statement(s) from ${file}`);
