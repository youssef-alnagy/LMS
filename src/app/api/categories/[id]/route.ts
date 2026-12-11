import { z } from "zod";
import { updateCategorySchema } from "@/features/categories/categories.schemas";
import { categoriesService } from "@/features/categories/server/categories.service";
import { UserRole } from "@/enums";
import { apiHandler, noContent } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

const params = z.object({ id: idField() });

export const GET = apiHandler({ auth: "public", params }, async ({ params: { id } }) =>
  categoriesService.getCategory(id),
);

export const PATCH = apiHandler(
  { roles: [UserRole.ADMIN], params, body: updateCategorySchema },
  async ({ params: { id }, body }) => categoriesService.updateCategory(id, body),
);

export const DELETE = apiHandler(
  { roles: [UserRole.ADMIN], params },
  async ({ params: { id } }) => {
    await categoriesService.remove(id);
    return noContent();
  },
);
