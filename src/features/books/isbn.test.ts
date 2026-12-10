import { describe, expect, it } from "vitest";
import { isValidIsbn, isValidIsbn10, isValidIsbn13, normalizeIsbn } from "./isbn";

describe("isbn", () => {
  it("normalises hyphens, spaces and lower-case x", () => {
    expect(normalizeIsbn("0-306-40615-2")).toBe("0306406152");
    expect(normalizeIsbn(" 080442957x ")).toBe("080442957X");
  });

  it("validates ISBN-10 checksums including X", () => {
    expect(isValidIsbn10("0306406152")).toBe(true);
    expect(isValidIsbn10("080442957X")).toBe(true);
    expect(isValidIsbn10("0306406153")).toBe(false);
    expect(isValidIsbn10("X306406152")).toBe(false);
  });

  it("validates ISBN-13 checksums", () => {
    expect(isValidIsbn13("9780306406157")).toBe(true);
    expect(isValidIsbn13("9780306406158")).toBe(false);
    expect(isValidIsbn13("978030640615X")).toBe(false);
  });

  it("accepts formatted input", () => {
    expect(isValidIsbn("978-0-306-40615-7")).toBe(true);
    expect(isValidIsbn("12345")).toBe(false);
  });
});
