import { endpoint } from "@/lib/api-client";
import type { PaginatedResponse } from "@/types/api";
import type {
  CreateCategoryBody,
  ListCategoriesQuery,
  UpdateCategoryBody,
} from "../categories.schemas";
import type { CategoryDto } from "../categories.types";

export const categoriesApi = {
  list: endpoint<{ query: ListCategoriesQuery; response: PaginatedResponse<CategoryDto> }>(
    "GET",
    "/categories",
  ),
  get: endpoint<{ params: { id: number }; response: CategoryDto }>("GET", "/categories/:id"),
  create: endpoint<{ body: CreateCategoryBody; response: CategoryDto }>("POST", "/categories"),
  update: endpoint<{ params: { id: number }; body: UpdateCategoryBody; response: CategoryDto }>(
    "PATCH",
    "/categories/:id",
  ),
  remove: endpoint<{ params: { id: number }; response: void }>("DELETE", "/categories/:id"),
};
