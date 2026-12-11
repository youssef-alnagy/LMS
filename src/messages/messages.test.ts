import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { catalogFiles, MESSAGE_FILES } from "./catalog";

type Tree = { [key: string]: string | Tree };

function keys(tree: Tree, prefix = ""): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string" ? [`${prefix}${key}`] : keys(value, `${prefix}${key}.`),
  );
}

describe("feature message files", () => {
  it("lists every file on disk, for both locales", () => {
    for (const locale of ["en", "ar"] as const) {
      const onDisk = readdirSync(path.join(__dirname, locale))
        .filter((file) => file.endsWith(".json"))
        .map((file) => file.replace(/\.json$/, ""))
        .sort();
      expect(onDisk).toEqual([...MESSAGE_FILES].sort());
    }
  });

  it("has the same keys in Arabic and English, file by file", () => {
    for (const file of MESSAGE_FILES) {
      expect(keys(catalogFiles.ar[file] as Tree).sort(), file).toEqual(keys(catalogFiles.en[file] as Tree).sort());
    }
  });

  it("gives every top-level namespace to exactly one file", () => {
    const owner = new Map<string, string>();
    for (const file of MESSAGE_FILES) {
      for (const namespace of Object.keys(catalogFiles.en[file])) {
        expect(owner.get(namespace), `${namespace} is in ${owner.get(namespace)} and ${file}`).toBeUndefined();
        owner.set(namespace, file);
      }
    }
  });

  it("has no empty translations", () => {
    for (const locale of ["en", "ar"] as const) {
      for (const file of MESSAGE_FILES) {
        const tree = catalogFiles[locale][file] as Tree;
        const empty = keys(tree).filter((key) => {
          const value = key.split(".").reduce<string | Tree>((node, part) => (node as Tree)[part]!, tree);
          return typeof value === "string" && value.trim() === "";
        });
        expect(empty, `${locale}/${file}`).toEqual([]);
      }
    }
  });
});
