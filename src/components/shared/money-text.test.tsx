import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/components/ui/test-utils";
import { MoneyText } from "./money-text";

describe("MoneyText", () => {
  it("formats with two decimals and the currency label", () => {
    renderWithIntl(<MoneyText amount="12.5" />);
    expect(screen.getByText("12.50 EGP")).toBeInTheDocument();
  });

  it("keeps thousands grouping and does not lose cents", () => {
    renderWithIntl(<MoneyText amount="1234.05" />);
    expect(screen.getByText("1,234.05 EGP")).toBeInTheDocument();
  });

  it("uses the Arabic currency label in ar", () => {
    const { container } = renderWithIntl(<MoneyText amount="3" />, { locale: "ar" });
    expect(container.textContent).toMatch(/ج\.م|جنيه/);
  });
});
