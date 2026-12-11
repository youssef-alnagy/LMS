// Usage: npm run db:migration:generate -- <PascalCaseName>
// Generates a migration from entity changes, then reminds you to register it in
// src/lib/database/migrations/index.ts (explicit registry; globs do not survive bundling).
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";

const name = process.argv[2];
if (!name || !/^[A-Z][A-Za-z0-9]+$/.test(name)) {
  console.error("Usage: npm run db:migration:generate -- <PascalCaseName>");
  process.exit(1);
}
execFileSync(
  "npx",
  [
    "tsx",
    "--env-file-if-exists=.env",
    "./node_modules/typeorm/cli.js",
    "migration:generate",
    "-d",
    "src/lib/database/data-source.ts",
    "-p",
    `src/lib/database/migrations/${name}`,
  ],
  { stdio: "inherit" },
);
const generated = readdirSync("src/lib/database/migrations")
  .filter((file) => file.endsWith(`-${name}.ts`))
  .sort()
  .at(-1);
if (generated) {
  execFileSync(
    "node",
    ["scripts/strip-migration-drift.mjs", `src/lib/database/migrations/${generated}`],
    {
      stdio: "inherit",
    },
  );
}
console.log("\nReview the SQL, then add the new class to src/lib/database/migrations/index.ts.");
