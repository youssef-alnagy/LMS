"use client";

import { LoanStatusBadge } from "@/components/shared/status-badge";
import { LoanStatus } from "@/enums";
import type { LoanDto } from "../loans.types";

/** A loan past its due date is shown as overdue even before the nightly job flips its status. */
export function displayLoanStatus(loan: Pick<LoanDto, "status" | "isOverdue">): LoanStatus {
  return loan.isOverdue && loan.status === LoanStatus.ACTIVE ? LoanStatus.OVERDUE : loan.status;
}

export function LoanStatusCell({ loan }: { loan: LoanDto }) {
  return <LoanStatusBadge status={displayLoanStatus(loan)} />;
}
