import { createCategorySchema, listCategoriesQuery } from "@/features/categories/categories.schemas";
import { categoriesService } from "@/features/categories/server/categories.service";
import { UserRole } from "@/enums";
import { apiHandler, created } from "@/lib/http/api-handler";

export const GET = apiHandler({ auth: "public", query: listCategoriesQuery }, async ({ query }) =>
  categoriesService.list(query),
);

export const POST = apiHandler({ roles: [UserRole.ADMIN], body: createCategorySchema }, async ({ body }) =>
  created(await categoriesService.createCategory(body)),
);
