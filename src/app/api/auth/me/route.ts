import { usersService } from "@/features/users/server/users.service";
import { apiHandler } from "@/lib/http/api-handler";

export const GET = apiHandler({}, async ({ user }) => usersService.getProfile(user.id));
