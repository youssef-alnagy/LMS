import { UserStatus } from "@/enums";
import type { MemberLookupResult } from "@/features/members/members.types";
import { toMoney } from "@/lib/money";

export type IssueBlock = "notActive" | "limit" | "fines";

/** Client-side mirror of the issue eligibility the server enforces (BR-02, BR-07, FR-21/23). */
export function issueBlocks(lookup: MemberLookupResult): IssueBlock[] {
  const blocks: IssueBlock[] = [];
  if (lookup.member.status !== UserStatus.ACTIVE) blocks.push("notActive");
  if (lookup.activeLoans >= lookup.maxActiveLoans) blocks.push("limit");
  if (toMoney(lookup.unpaidFinesTotal).gt(0)) blocks.push("fines");
  return blocks;
}
