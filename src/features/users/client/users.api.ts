import { endpoint } from "@/lib/api-client";
import type { PaginatedResponse } from "@/types/api";
import type { ChangeRoleBody, CreateStaffBody, ListUsersQuery, StaffStatusBody } from "../staff.schemas";
import type { UpdateProfileBody } from "../users.schemas";
import type { UserDetails, UserProfile } from "../users.types";

export const usersApi = {
  updateMyProfile: endpoint<{ body: UpdateProfileBody; response: UserProfile }>("PATCH", "/me/profile"),
  /** Admin staff-account management (API_DESIGN §6). */
  list: endpoint<{ query: ListUsersQuery; response: PaginatedResponse<UserProfile> }>("GET", "/users"),
  get: endpoint<{ params: { id: number }; response: UserDetails }>("GET", "/users/:id"),
  create: endpoint<{ body: CreateStaffBody; response: UserProfile }>("POST", "/users"),
  changeRole: endpoint<{ params: { id: number }; body: ChangeRoleBody; response: UserProfile }>(
    "PATCH",
    "/users/:id/role",
  ),
  setStatus: endpoint<{ params: { id: number }; body: StaffStatusBody; response: UserProfile }>(
    "PATCH",
    "/users/:id/status",
  ),
};
