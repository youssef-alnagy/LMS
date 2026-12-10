import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/components/ui/test-utils";
import { IdText, toLatinDigits } from "./id-text";

describe("IdText", () => {
  it("renders Latin digits, ltr, under the ar locale", () => {
    renderWithIntl(<IdText value={1042} prefix="#" />, { locale: "ar" });
    const el = screen.getByText("#1042");
    expect(el).toHaveAttribute("dir", "ltr");
    expect(el.className).toContain("tabular-nums");
  });

  it("normalises Arabic-Indic digits to Latin", () => {
    expect(toLatinDigits("٩٧٨٠١٢٣")).toBe("9780123");
    expect(toLatinDigits("۱۲۳")).toBe("123");
  });

  it("keeps ISBN hyphens and X check digits", () => {
    renderWithIntl(<IdText value="978-0-306-40615-X" />);
    expect(screen.getByText("978-0-306-40615-X")).toBeInTheDocument();
  });
});
