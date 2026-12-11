import { apiHandler } from "@/lib/http/api-handler";
import { NotFoundError } from "@/lib/http/errors";

/** Unknown `/api/*` URLs answer with the standard JSON error body instead of Next's HTML 404 page. */
const unknownEndpoint = apiHandler({ auth: "public", passive: true }, async () => {
  throw new NotFoundError();
});

export {
  unknownEndpoint as DELETE,
  unknownEndpoint as GET,
  unknownEndpoint as PATCH,
  unknownEndpoint as POST,
  unknownEndpoint as PUT,
};
