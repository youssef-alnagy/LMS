import { authService } from "@/features/auth/server/auth.service";
import { changePasswordSchema } from "@/features/auth/auth.schemas";
import { apiHandler, noContent } from "@/lib/http/api-handler";

export const POST = apiHandler({ body: changePasswordSchema }, async ({ body, user }) => {
  await authService.changePassword(user.id, body);
  return noContent();
});
