import { describe, expect, it } from "vitest";
import { lookupResult, MEMBER } from "../../test-fixtures";
import { issueBlocks } from "./issue-blocks";

describe("issueBlocks", () => {
  it("is empty for an active member under the limit with no fines", () => {
    expect(issueBlocks(lookupResult())).toEqual([]);
  });

  it("flags a member who is not active", () => {
    expect(issueBlocks(lookupResult({ member: { ...MEMBER, status: "SUSPENDED" } }))).toEqual([
      "notActive",
    ]);
  });

  it("flags the loan limit and unpaid fines together", () => {
    expect(
      issueBlocks(lookupResult({ activeLoans: 5, maxActiveLoans: 5, unpaidFinesTotal: "3.50" })),
    ).toEqual(["limit", "fines"]);
  });
});
