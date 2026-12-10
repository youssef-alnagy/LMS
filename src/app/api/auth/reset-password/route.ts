import { authService } from "@/features/auth/server/auth.service";
import { resetPasswordSchema } from "@/features/auth/auth.schemas";
import { apiHandler, noContent } from "@/lib/http/api-handler";

export const POST = apiHandler({ auth: "public", body: resetPasswordSchema }, async ({ body }) => {
  await authService.resetPassword(body);
  return noContent();
});
