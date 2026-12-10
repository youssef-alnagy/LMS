import { STAFF_ROLES } from "@/enums";
import { createAuthorSchema, listAuthorsQuery } from "@/features/authors/authors.schemas";
import { authorsService } from "@/features/authors/server/authors.service";
import { apiHandler, created } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: STAFF_ROLES, query: listAuthorsQuery }, async ({ query }) =>
  authorsService.list(query),
);

export const POST = apiHandler({ roles: STAFF_ROLES, body: createAuthorSchema }, async ({ body }) =>
  created(await authorsService.createAuthor(body)),
);
