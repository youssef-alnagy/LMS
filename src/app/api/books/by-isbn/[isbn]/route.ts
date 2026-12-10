import { z } from "zod";
import { STAFF_ROLES } from "@/enums";
import { booksService } from "@/features/books/server/books.service";
import { apiHandler } from "@/lib/http/api-handler";

const params = z.object({ isbn: z.string().trim().min(1).max(40) });

export const GET = apiHandler({ roles: STAFF_ROLES, params }, async ({ params: { isbn } }) =>
  booksService.getByIsbn(isbn),
);
