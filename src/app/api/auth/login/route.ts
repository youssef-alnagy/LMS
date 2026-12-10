import { authService } from "@/features/auth/server/auth.service";
import { loginSchema } from "@/features/auth/auth.schemas";
import { startSession } from "@/lib/auth/session";
import { apiHandler } from "@/lib/http/api-handler";

export const POST = apiHandler({ auth: "public", body: loginSchema }, async ({ body }) => {
  const profile = await authService.login(body);
  await startSession(profile.id, profile.role);
  return profile;
});
