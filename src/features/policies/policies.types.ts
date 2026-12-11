/** GET/PUT /api/policies. Money values are 2-decimal strings. */
export interface PolicyDto {
  loanPeriodDays: number;
  maxActiveLoans: number;
  maxRenewals: number;
  dailyFineRate: string;
  fineCap: string;
  reservationHoldDays: number;
  updatedAt: string;
  updatedBy: { id: number; fullName: string } | null;
}

/** The six editable values (audit `POLICY_CHANGED` details hold `{ before, after }` of this shape). */
export type PolicyValues = Omit<PolicyDto, "updatedAt" | "updatedBy">;
