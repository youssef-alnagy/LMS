import { authService } from "@/features/auth/server/auth.service";
import { registerSchema } from "@/features/auth/auth.schemas";
import { apiHandler, created } from "@/lib/http/api-handler";

export const POST = apiHandler({ auth: "public", body: registerSchema }, async ({ body }) =>
  created(await authService.register(body)),
);
