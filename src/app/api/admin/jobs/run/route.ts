import { UserRole } from "@/enums";
import { ForbiddenError, UnauthorizedError } from "@/lib/http/errors";
import { apiHandler } from "@/lib/http/api-handler";
import { hasValidCronBearer } from "@/lib/jobs/cron-auth";
import { runMaintenance } from "@/lib/jobs/run-maintenance";

/**
 * API_DESIGN §15: an Admin session (CSRF-protected like any session request), or an external cron
 * sending `Authorization: Bearer $CRON_SECRET`. The bearer path has no session and therefore no
 * CSRF token; it is only accepted when CRON_SECRET is configured and matches (constant time).
 */
export const POST = apiHandler({ auth: "public" }, async ({ request, user }) => {
  if (!hasValidCronBearer(request)) {
    if (!user) throw new UnauthorizedError();
    if (user.role !== UserRole.ADMIN) throw new ForbiddenError();
  }
  return runMaintenance();
});
