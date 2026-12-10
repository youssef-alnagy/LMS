import { endpoint } from "@/lib/api-client";
import type { UserProfile } from "@/features/users/users.types";
import type { PaginatedResponse } from "@/types/api";
import type {
  CreateMemberBody,
  ListMembersQuery,
  MemberLookupQuery,
  MemberStatusBody,
  UpdateMemberBody,
} from "../members.schemas";
import type { MemberDetails, MemberListItem, MemberLookupResult } from "../members.types";

/** Member loans/reservations/fines endpoints arrive with their features in Phases 7–8. */
export const membersApi = {
  list: endpoint<{ query: ListMembersQuery; response: PaginatedResponse<MemberListItem> }>("GET", "/members"),
  lookup: endpoint<{ query: MemberLookupQuery; response: MemberLookupResult }>("GET", "/members/lookup"),
  get: endpoint<{ params: { id: number }; response: MemberDetails }>("GET", "/members/:id"),
  create: endpoint<{ body: CreateMemberBody; response: UserProfile }>("POST", "/members"),
  update: endpoint<{ params: { id: number }; body: UpdateMemberBody; response: UserProfile }>("PATCH", "/members/:id"),
  setStatus: endpoint<{ params: { id: number }; body: MemberStatusBody; response: UserProfile }>(
    "POST",
    "/members/:id/status",
  ),
};
