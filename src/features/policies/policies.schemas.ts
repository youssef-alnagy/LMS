import { z } from "zod";
import { intField, moneyField } from "@/lib/validation/fields";

/** PUT /api/policies (FR-41). Bounds per Proposal D-33. All six values are required. */
export const updatePolicySchema = z
  .object({
    loanPeriodDays: intField(1, 365),
    maxActiveLoans: intField(1, 50),
    maxRenewals: intField(0, 10),
    reservationHoldDays: intField(1, 30),
    dailyFineRate: moneyField(0, 10000),
    fineCap: moneyField(0, 10000),
  })
  .refine((value) => Number(value.fineCap) >= Number(value.dailyFineRate), {
    message: "validation.fineCapBelowRate",
    path: ["fineCap"],
  });
export type UpdatePolicyInput = z.input<typeof updatePolicySchema>;
export type UpdatePolicyBody = z.output<typeof updatePolicySchema>;
