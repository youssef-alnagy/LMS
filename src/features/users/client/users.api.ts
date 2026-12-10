import { endpoint } from "@/lib/api-client";
import type { PaginatedResponse } from "@/types/api";
import type { ChangeRoleBody, CreateStaffBody, ListUsersQuery, StaffStatusBody } from "../staff.schemas";
import type { UpdateProfileBody } from "../users.schemas";
import type { UserProfile } from "../users.types";

export const usersApi = {
  updateMyProfile: endpoint<{ body: UpdateProfileBody; response: UserProfile }>("PATCH", "/me/profile"),
  /** Admin staff-account management (API_DESIGN §6). */
  list: endpoint<{ query: ListUsersQuery; response: PaginatedResponse<UserProfile> }>("GET", "/users"),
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
