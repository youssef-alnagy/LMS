import type { FineDto } from "./fines.types";

export function fine(overrides: Partial<FineDto> = {}): FineDto {
  return {
    id: 5,
    loanId: 101,
    member: { id: 7, fullName: "Mona Member" },
    book: { id: 42, title: "Dune" },
    amount: "12.00",
    reason: "Returned 6 days late",
    status: "UNPAID",
    createdAt: "2026-12-10T10:00:00.000Z",
    paidAt: null,
    waivedAt: null,
    waiverReason: null,
    ...overrides,
  };
}
