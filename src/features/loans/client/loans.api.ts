import { endpoint } from "@/lib/api-client";
import type { PaginatedResponse } from "@/types/api";
import type { ActiveLoanLookupQuery, IssueLoanBody, ListLoansQuery, MemberLoansQuery } from "../loans.schemas";
import type { LoanDto, ReturnResult } from "../loans.types";

export const loansApi = {
  issue: endpoint<{ body: IssueLoanBody; response: LoanDto }>("POST", "/loans"),
  list: endpoint<{ query: ListLoansQuery; response: PaginatedResponse<LoanDto> }>("GET", "/loans"),
  activeLookup: endpoint<{ query: ActiveLoanLookupQuery; response: LoanDto[] }>("GET", "/loans/active-lookup"),
  get: endpoint<{ params: { id: number }; response: LoanDto }>("GET", "/loans/:id"),
  return: endpoint<{ params: { id: number }; response: ReturnResult }>("POST", "/loans/:id/return"),
  renew: endpoint<{ params: { id: number }; response: LoanDto }>("POST", "/loans/:id/renew"),
  myLoans: endpoint<{ query: MemberLoansQuery; response: PaginatedResponse<LoanDto> }>("GET", "/me/loans"),
  memberLoans: endpoint<{ params: { id: number }; query: MemberLoansQuery; response: PaginatedResponse<LoanDto> }>(
    "GET",
    "/members/:id/loans",
  ),
};
