import { z } from "zod";
import { booksService } from "@/features/books/server/books.service";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

const params = z.object({ id: idField() });

/** Public, same access as `GET /api/books/:id`. */
export const GET = apiHandler({ auth: "public", params }, async ({ params: { id } }) => booksService.getRelated(id));
