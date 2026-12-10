import { z } from "zod";
import { optionalText, paginationQuery, requiredText } from "@/lib/validation/fields";

export const createCategorySchema = z.object({
  name: requiredText(100),
  description: optionalText(1000),
});
export type CreateCategoryBody = z.output<typeof createCategorySchema>;

export const updateCategorySchema = createCategorySchema.partial();
export type UpdateCategoryBody = z.output<typeof updateCategorySchema>;

export const listCategoriesQuery = paginationQuery;
export type ListCategoriesQuery = z.input<typeof listCategoriesQuery>;
