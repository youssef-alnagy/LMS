import "server-only";
import type { EntityManager, SelectQueryBuilder } from "typeorm";
import { LoanStatus } from "@/enums";
import { isOverdue } from "../loan.rules";
import type { LoanDto } from "../loans.types";
import { Loan } from "./loan.entity";

/** Loan with the joined book/member/issuer columns the DTO needs. */
export type LoanWithRefs = Loan;

/** Base query: loans joined to book, member and issuer, selecting only the columns the DTO shows. */
export function loanQuery(manager: EntityManager): SelectQueryBuilder<Loan> {
  return manager
    .getRepository(Loan)
    .createQueryBuilder("l")
    .innerJoin("l.book", "b")
    .innerJoin("l.member", "m")
    .innerJoin("l.issuedBy", "i")
    .addSelect(["b.id", "b.title", "b.isbn", "m.id", "m.fullName", "i.id", "i.fullName"]);
}

/** `today` is the library calendar date; an ACTIVE loan past its due date is shown as overdue. */
export function toLoanDto(loan: LoanWithRefs, today: string): LoanDto {
  return {
    id: loan.id,
    book: { id: loan.book.id, title: loan.book.title, isbn: loan.book.isbn },
    member: { id: loan.member.id, fullName: loan.member.fullName },
    issuedBy: { id: loan.issuedBy.id, fullName: loan.issuedBy.fullName },
    issueDate: loan.issueDate,
    dueDate: loan.dueDate,
    returnDate: loan.returnDate,
    renewalCount: loan.renewalCount,
    status: loan.status,
    isOverdue: loan.status === LoanStatus.OVERDUE || isOverdue(loan, today),
  };
}
