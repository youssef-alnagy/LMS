import { describe, expect, it } from "vitest";
import { createBookSchema, updateBookSchema } from "./books.schemas";
import { makeExcerpt } from "./server/books.mapper";

const base = { title: "T", isbn: "9780451524935", authorIds: [1], categoryId: 1, language: "en", totalCopies: 1 };
const parseCover = (coverUrl: unknown) => createBookSchema.safeParse({ ...base, coverUrl });

describe("coverUrl validation", () => {
  it("is optional", () => {
    expect(createBookSchema.parse(base).coverUrl ?? null).toBeNull();
    expect("coverUrl" in updateBookSchema.parse({ title: "x" })).toBe(false);
  });

  it("accepts https URLs and /covers/ paths", () => {
    expect(parseCover("https://covers.openlibrary.org/b/isbn/9780451524935-L.jpg")).toMatchObject({ success: true });
    expect(parseCover("/covers/1984.jpg").data?.coverUrl).toBe("/covers/1984.jpg");
    expect(parseCover("  https://example.org/a.png  ").data?.coverUrl).toBe("https://example.org/a.png");
  });

  it("turns an empty string or null into null", () => {
    expect(parseCover("").data?.coverUrl).toBeNull();
    expect(parseCover("   ").data?.coverUrl).toBeNull();
    expect(parseCover(null).data?.coverUrl).toBeNull();
    expect(updateBookSchema.parse({ coverUrl: "" }).coverUrl).toBeNull();
  });

  it("rejects http, other schemes, other paths, traversal, whitespace and over-long values", () => {
    for (const bad of [
      "http://example.org/a.jpg",
      "javascript:alert(1)",
      "data:image/png;base64,AAAA",
      "//evil.example/a.jpg",
      "/images/a.jpg",
      "/covers/",
      "/covers/../secret.jpg",
      "https://",
      "https://exa mple.org/a.jpg",
      "not a url",
      `https://example.org/${"a".repeat(500)}`,
    ]) {
      expect(parseCover(bad).success, bad).toBe(false);
    }
    expect(updateBookSchema.safeParse({ coverUrl: "ftp://x/y.jpg" }).success).toBe(false);
  });
});

describe("makeExcerpt", () => {
  it("returns null for empty input and short text unchanged", () => {
    expect(makeExcerpt(null)).toBeNull();
    expect(makeExcerpt("   ")).toBeNull();
    expect(makeExcerpt("Short  text\nhere.")).toBe("Short text here.");
  });

  it("cuts long text at a word boundary within ~180 characters and appends an ellipsis", () => {
    const text = Array.from({ length: 100 }, (_, i) => `w${i}`).join(" ");
    const excerpt = makeExcerpt(text)!;
    expect(excerpt.endsWith("…")).toBe(true);
    expect(excerpt.length).toBeLessThanOrEqual(181);
    expect(text.startsWith(excerpt.slice(0, -1))).toBe(true);
    expect(text.charAt(excerpt.length - 1)).toBe(" "); // cut fell on a word boundary
  });

  it("works for Arabic text and unbroken strings", () => {
    const ar = Array.from({ length: 80 }, () => "رواية").join(" ");
    expect(makeExcerpt(ar)!.endsWith("…")).toBe(true);
    expect(makeExcerpt("x".repeat(400))).toBe(`${"x".repeat(180)}…`);
  });
});
