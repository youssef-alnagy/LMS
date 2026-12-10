import { describe, expect, it } from "vitest";
import { fineAmount, isChargeable } from "./fine.rules";

describe("fineAmount", () => {
  it("multiplies days by the daily rate", () => {
    expect(fineAmount(6, "2.00", "100.00")).toBe("12.00");
  });

  it("applies the cap (BR-06)", () => {
    expect(fineAmount(80, "2.00", "100.00")).toBe("100.00");
  });

  it("is exact with decimal rates", () => {
    expect(fineAmount(3, "0.10", "100.00")).toBe("0.30");
    expect(fineAmount(7, "1.15", "100.00")).toBe("8.05");
  });

  it("is zero when on time or when the rate is zero", () => {
    expect(fineAmount(0, "2.00", "100.00")).toBe("0.00");
    expect(fineAmount(-3, "2.00", "100.00")).toBe("0.00");
    expect(fineAmount(5, "0.00", "100.00")).toBe("0.00");
    expect(isChargeable("0.00")).toBe(false);
    expect(isChargeable("0.01")).toBe(true);
  });
});
