import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.join(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(tsx|css)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [full] : [];
  });
}

// Physical-direction Tailwind utilities break RTL: use ms/me/ps/pe/start/end/text-start/text-end/rounded-s/e instead.
const PHYSICAL = /(?<![\w-])(-?(?:ml|mr|pl|pr)-[\w[]|(?:left|right)-[\d[]|text-(?:left|right)\b|border-[lr](?:-|\b)|rounded-[lr](?:-|\b)|rounded-(?:tl|tr|bl|br)\b|float-(?:left|right))/;

describe("RTL: logical utilities only", () => {
  it("uses no physical left/right Tailwind utilities in components or pages", () => {
    const offenders = sourceFiles(SRC).flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line, i) => (/(class|className|cn\(|cva\()/.test(line) && PHYSICAL.test(line) ? [`${path.relative(SRC, file)}:${i + 1}`] : [])),
    );
    expect(offenders).toEqual([]);
  });
});
