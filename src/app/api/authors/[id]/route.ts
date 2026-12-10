import { z } from "zod";
import { STAFF_ROLES } from "@/enums";
import { updateAuthorSchema } from "@/features/authors/authors.schemas";
import { authorsService } from "@/features/authors/server/authors.service";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

const params = z.object({ id: idField() });

export const GET = apiHandler({ roles: STAFF_ROLES, params }, async ({ params: { id } }) =>
  authorsService.getAuthor(id),
);

export const PATCH = apiHandler(
  { roles: STAFF_ROLES, params, body: updateAuthorSchema },
  async ({ params: { id }, body }) => authorsService.updateAuthor(id, body),
);
