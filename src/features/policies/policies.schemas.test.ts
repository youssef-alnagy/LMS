import { describe, expect, it } from "vitest";
import { updatePolicySchema } from "./policies.schemas";

describe("updatePolicySchema", () => {
  const issues = (input: Record<string, unknown>) => {
    const result = updatePolicySchema.safeParse({
      loanPeriodDays: 14,
      maxActiveLoans: 5,
      maxRenewals: 2,
      reservationHoldDays: 3,
      dailyFineRate: "2.00",
      fineCap: "100.00",
      ...input,
    });
    return result.success ? [] : result.error.issues.map((i) => `${i.path.join(".")}:${i.message}`);
  };

  it("accepts the bounds and numeric strings", () => {
    expect(issues({})).toEqual([]);
    expect(issues({ loanPeriodDays: "1", maxActiveLoans: 50, maxRenewals: 0, reservationHoldDays: 30, dailyFineRate: 0, fineCap: 10000 })).toEqual([]);
  });

  it("rejects values outside the D-33 bounds", () => {
    expect(issues({ loanPeriodDays: 0 })).toHaveLength(1);
    expect(issues({ loanPeriodDays: 366 })).toHaveLength(1);
    expect(issues({ maxActiveLoans: 0 })).toHaveLength(1);
    expect(issues({ maxActiveLoans: 51 })).toHaveLength(1);
    expect(issues({ maxRenewals: -1 })).toHaveLength(1);
    expect(issues({ maxRenewals: 11 })).toHaveLength(1);
    expect(issues({ reservationHoldDays: 0 })).toHaveLength(1);
    expect(issues({ reservationHoldDays: 31 })).toHaveLength(1);
    expect(issues({ dailyFineRate: "-1" }).length).toBeGreaterThan(0);
    expect(issues({ fineCap: "10000.01" })).toHaveLength(1);
    expect(issues({ loanPeriodDays: 1.5 })).toHaveLength(1);
    expect(issues({ dailyFineRate: "1.234" })).toHaveLength(1);
  });

  it("requires every value and fineCap >= dailyFineRate", () => {
    expect(issues({ loanPeriodDays: undefined }).length).toBeGreaterThan(0);
    expect(issues({ dailyFineRate: "5.00", fineCap: "4.99" })).toEqual(["fineCap:validation.fineCapBelowRate"]);
    expect(issues({ dailyFineRate: "5.00", fineCap: "5.00" })).toEqual([]);
  });
});
