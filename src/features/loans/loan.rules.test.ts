import { describe, expect, it } from "vitest";
import { LoanStatus } from "@/enums";
import {
  checkIssue,
  checkRenew,
  dueDateFor,
  isDueSoon,
  isOverdue,
  overdueDays,
  renewedDueDate,
  type IssueCheckInput,
  type RenewCheckInput,
} from "./loan.rules";

const issueOk: IssueCheckInput = {
  memberActive: true,
  openLoans: 0,
  hasUnpaidFines: false,
  bookArchived: false,
  availableCopies: 1,
  memberHasReadyHold: false,
  maxActiveLoans: 5,
};

const renewOk: RenewCheckInput = {
  status: LoanStatus.ACTIVE,
  dueDate: "2026-03-15",
  renewalCount: 0,
  maxRenewals: 2,
  today: "2026-03-10",
  reservedByOther: false,
  memberActive: true,
};

describe("loan dates", () => {
  it("sets the due date one loan period after issue (FR-22)", () => {
    expect(dueDateFor("2026-03-01", 14)).toBe("2026-03-15");
  });

  it("is overdue only after the due date and while not returned", () => {
    expect(isOverdue({ dueDate: "2026-03-15", returnDate: null }, "2026-03-15")).toBe(false);
    expect(isOverdue({ dueDate: "2026-03-15", returnDate: null }, "2026-03-16")).toBe(true);
    expect(isOverdue({ dueDate: "2026-03-15", returnDate: "2026-03-20" }, "2026-03-21")).toBe(false);
  });

  it("counts late days and never goes negative", () => {
    expect(overdueDays("2026-03-15", "2026-03-21")).toBe(6);
    expect(overdueDays("2026-03-15", "2026-03-15")).toBe(0);
    expect(overdueDays("2026-03-15", "2026-03-10")).toBe(0);
  });

  it("flags due-soon loans within two days, including the due date itself", () => {
    expect(isDueSoon("2026-03-15", "2026-03-13")).toBe(true);
    expect(isDueSoon("2026-03-15", "2026-03-15")).toBe(true);
    expect(isDueSoon("2026-03-15", "2026-03-12")).toBe(false);
    expect(isDueSoon("2026-03-15", "2026-03-16")).toBe(false);
  });

  it("renews from the current due date (BR-03)", () => {
    expect(renewedDueDate("2026-03-15", 14)).toBe("2026-03-29");
  });
});

describe("checkIssue", () => {
  it("allows a valid issue", () => {
    expect(checkIssue(issueOk)).toBeNull();
  });

  it("applies the rules in the documented order", () => {
    expect(checkIssue({ ...issueOk, memberActive: false, openLoans: 9 })).toBe("MEMBER_NOT_ACTIVE");
    expect(checkIssue({ ...issueOk, openLoans: 5, hasUnpaidFines: true })).toBe("LOAN_LIMIT_REACHED");
    expect(checkIssue({ ...issueOk, hasUnpaidFines: true, bookArchived: true })).toBe("MEMBER_HAS_UNPAID_FINES");
    expect(checkIssue({ ...issueOk, bookArchived: true, availableCopies: 0 })).toBe("BOOK_ARCHIVED");
    expect(checkIssue({ ...issueOk, availableCopies: 0 })).toBe("NO_COPY_AVAILABLE");
  });

  it("lets a READY hold be collected even with no free copy", () => {
    expect(checkIssue({ ...issueOk, availableCopies: 0, memberHasReadyHold: true })).toBeNull();
  });
});

describe("checkRenew", () => {
  it("allows a valid renewal", () => {
    expect(checkRenew(renewOk)).toBeNull();
    expect(checkRenew({ ...renewOk, today: "2026-03-15" })).toBeNull();
  });

  it("refuses returned, overdue, over-limit, reserved and inactive cases", () => {
    expect(checkRenew({ ...renewOk, status: LoanStatus.RETURNED })).toBe("LOAN_NOT_ACTIVE");
    expect(checkRenew({ ...renewOk, status: LoanStatus.OVERDUE })).toBe("LOAN_OVERDUE");
    expect(checkRenew({ ...renewOk, today: "2026-03-16" })).toBe("LOAN_OVERDUE");
    expect(checkRenew({ ...renewOk, renewalCount: 2 })).toBe("RENEWAL_LIMIT_REACHED");
    expect(checkRenew({ ...renewOk, reservedByOther: true })).toBe("BOOK_RESERVED_BY_OTHER");
    expect(checkRenew({ ...renewOk, memberActive: false })).toBe("MEMBER_NOT_ACTIVE");
  });
});
