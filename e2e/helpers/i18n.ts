import fs from "node:fs";
import path from "node:path";

export type Locale = "ar" | "en";
type Tree = { [key: string]: string | Tree };

const MESSAGES_DIR = path.resolve(__dirname, "../../src/messages");
const cache = new Map<Locale, Tree>();

/** Merges every `src/messages/<locale>/*.json` file: the same catalogue the app renders from. */
function load(locale: Locale): Tree {
  const hit = cache.get(locale);
  if (hit) return hit;
  const merged: Tree = {};
  const dir = path.join(MESSAGES_DIR, locale);
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    Object.assign(merged, JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as Tree);
  }
  cache.set(locale, merged);
  return merged;
}

/**
 * Looks a message up by its dotted key (`auth.login.submit`) and fills `{name}` placeholders.
 * Plural/ICU messages are not expanded; assert on those with a regular expression instead.
 */
export function message(locale: Locale, key: string, params: Record<string, string | number> = {}): string {
  let node: string | Tree | undefined = load(locale);
  for (const part of key.split(".")) {
    if (node === undefined || typeof node === "string") break;
    node = node[part];
  }
  if (typeof node !== "string") throw new Error(`Missing ${locale} message "${key}"`);
  return node.replace(/\{(\w+)\}/g, (_m, name: string) => String(params[name] ?? `{${name}}`));
}

export type Translate = (key: string, params?: Record<string, string | number>) => string;
export const translator = (locale: Locale): Translate => (key, params) => message(locale, key, params);

/** Escapes text for use inside a RegExp (message strings contain "." "(" and so on). */
export const esc = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Pattern for a message with placeholders whose values are not worth predicting (amounts, dates):
 * pass `"§"` for them, `loose(t("key", { amount: "§" }))`.
 */
export const loose = (text: string): RegExp => new RegExp(esc(text).replaceAll("§", ".+?"));
