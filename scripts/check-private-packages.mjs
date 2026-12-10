// Fails if any private/internal package namespace is referenced (C-09, C-07).
// Run before every commit: `npm run check:private`.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const FORBIDDEN = /@(kira-joo|skil-dev)\//;
const roots = ["package.json", "package-lock.json", "src", "scripts", "next.config.ts"];
const offenders = [];

function scan(path) {
  const stat = statSync(path, { throwIfNoEntry: false });
  if (!stat) return;
  if (stat.isDirectory()) {
    for (const entry of readdirSync(path)) scan(join(path, entry));
    return;
  }
  if (path.endsWith("check-private-packages.mjs")) return;
  if (FORBIDDEN.test(readFileSync(path, "utf8"))) offenders.push(path);
}

roots.forEach(scan);
if (offenders.length) {
  console.error("Private package references found:\n" + offenders.join("\n"));
  process.exit(1);
}
console.log("OK: no private package references.");
