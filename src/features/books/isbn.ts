/** ISBN helpers (FR-10). Client-safe and pure. */

/** Strips hyphens and spaces and upper-cases a trailing x. */
export function normalizeIsbn(input: string): string {
  return input.replace(/[\s-]/g, "").toUpperCase();
}

export function isValidIsbn10(isbn: string): boolean {
  if (!/^\d{9}[\dX]$/.test(isbn)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const ch = isbn[i] as string;
    const value = ch === "X" ? 10 : Number(ch);
    sum += value * (10 - i);
  }
  return sum % 11 === 0;
}

export function isValidIsbn13(isbn: string): boolean {
  if (!/^\d{13}$/.test(isbn)) return false;
  let sum = 0;
  for (let i = 0; i < 13; i++) sum += Number(isbn[i]) * (i % 2 === 0 ? 1 : 3);
  return sum % 10 === 0;
}

/** True when the (normalised) value is a valid ISBN-10 or ISBN-13. */
export function isValidIsbn(input: string): boolean {
  const isbn = normalizeIsbn(input);
  return isValidIsbn10(isbn) || isValidIsbn13(isbn);
}
