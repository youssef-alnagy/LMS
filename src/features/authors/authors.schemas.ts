import { z } from "zod";
import { optionalText, paginationQuery, requiredText } from "@/lib/validation/fields";

export const createAuthorSchema = z.object({
  name: requiredText(150),
  biography: optionalText(5000),
});
export type CreateAuthorBody = z.output<typeof createAuthorSchema>;

export const updateAuthorSchema = createAuthorSchema.partial();
export type UpdateAuthorBody = z.output<typeof updateAuthorSchema>;

export const listAuthorsQuery = paginationQuery;
export type ListAuthorsQuery = z.input<typeof listAuthorsQuery>;
