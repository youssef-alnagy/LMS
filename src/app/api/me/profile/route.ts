import { usersService } from "@/features/users/server/users.service";
import { updateProfileSchema } from "@/features/users/users.schemas";
import { apiHandler } from "@/lib/http/api-handler";

export const PATCH = apiHandler({ body: updateProfileSchema }, async ({ body, user }) =>
  usersService.updateProfile(user.id, body),
);
