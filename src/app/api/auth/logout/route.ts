import { endSession } from "@/lib/auth/session";
import { apiHandler, noContent } from "@/lib/http/api-handler";

// Public on purpose: logging out must always clear the cookies, even when the session is already
// invalid (expired, or the account was deactivated). CSRF is still enforced when a session exists.
export const POST = apiHandler({ auth: "public" }, async () => {
  await endSession();
  return noContent();
});
