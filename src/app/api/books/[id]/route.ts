import { z } from "zod";
import { STAFF_ROLES } from "@/enums";
import { updateBookSchema } from "@/features/books/books.schemas";
import { booksService } from "@/features/books/server/books.service";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

const params = z.object({ id: idField() });

export const GET = apiHandler({ auth: "public", params }, async ({ params: { id }, user }) =>
  booksService.getById(id, user),
);

export const PATCH = apiHandler({ roles: STAFF_ROLES, params, body: updateBookSchema }, async ({ params: { id }, body }) =>
  booksService.updateBook(id, body),
);
