/**
 * Validation messages are translation keys, optionally with parameters, so the same Zod
 * schema produces translated errors in the browser (CustomForm) and on the server (apiHandler).
 *
 *   msg("validation.maxLength", { max: 150 })  →  "validation.maxLength?max=150"
 *
 * Client-safe: no server imports.
 */

export type MessageParams = Record<string, string | number>;

export function msg(key: string, params?: MessageParams): string {
  if (!params || Object.keys(params).length === 0) return key;
  const query = Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  return `${key}?${query}`;
}

export function parseMessage(raw: string): { key: string; params: MessageParams } {
  const index = raw.indexOf("?");
  if (index === -1) return { key: raw, params: {} };
  const key = raw.slice(0, index);
  const params: MessageParams = {};
  for (const part of raw.slice(index + 1).split("&")) {
    const [k, v = ""] = part.split("=");
    if (!k) continue;
    const decoded = decodeURIComponent(v);
    const asNumber = Number(decoded);
    params[decodeURIComponent(k)] = decoded !== "" && !Number.isNaN(asNumber) ? asNumber : decoded;
  }
  return { key, params };
}

/** True when the string looks like one of our message keys (namespace.key). */
export function isMessageKey(raw: string): boolean {
  return /^[a-zA-Z]+(\.[a-zA-Z0-9_]+)+(\?.*)?$/.test(raw);
}

type Translator = {
  (key: string, values?: MessageParams): string;
  has: (key: string) => boolean;
};

/**
 * Translates a validation message with a root-level next-intl translator
 * (`useTranslations()` / `getTranslations()` without a namespace). Unknown keys and plain
 * text (e.g. server messages that are already translated) are returned unchanged.
 */
export function translateMessage(t: Translator, raw: string | undefined): string | undefined {
  if (!raw) return raw;
  if (!isMessageKey(raw)) return raw;
  const { key, params } = parseMessage(raw);
  return t.has(key) ? t(key, params) : raw;
}
