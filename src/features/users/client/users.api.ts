import { endpoint } from "@/lib/api-client";
import type { UpdateProfileBody } from "../users.schemas";
import type { UserProfile } from "../users.types";

export const usersApi = {
  updateMyProfile: endpoint<{ body: UpdateProfileBody; response: UserProfile }>("PATCH", "/me/profile"),
};
