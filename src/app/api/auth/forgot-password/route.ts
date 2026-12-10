import { authService } from "@/features/auth/server/auth.service";
import { forgotPasswordSchema } from "@/features/auth/auth.schemas";
import { accepted, apiHandler } from "@/lib/http/api-handler";

export const POST = apiHandler({ auth: "public", body: forgotPasswordSchema }, async ({ body }) => {
  await authService.forgotPassword(body);
  return accepted();
});
