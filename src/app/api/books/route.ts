import { STAFF_ROLES } from "@/enums";
import { createBookSchema, listBooksQuery } from "@/features/books/books.schemas";
import { booksService } from "@/features/books/server/books.service";
import { apiHandler, created } from "@/lib/http/api-handler";

export const GET = apiHandler({ auth: "public", query: listBooksQuery }, async ({ query, user }) =>
  booksService.list(query, user),
);

export const POST = apiHandler({ roles: STAFF_ROLES, body: createBookSchema }, async ({ body }) =>
  created(await booksService.createBook(body)),
);
