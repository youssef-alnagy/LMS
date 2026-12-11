"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import type { z } from "zod";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { toast } from "@/components/ui/toast";
import { useRouter } from "@/i18n/navigation";
import type { categoriesApi } from "../client/categories.api";
import { createCategorySchema, type CreateCategoryBody } from "../categories.schemas";
import type { CategoryDto } from "../categories.types";

type CategoryInput = z.input<typeof createCategorySchema>;

/** Form values for a category: the record when editing, the create defaults otherwise. */
function toCategoryFormValues(oldData?: CategoryDto): CategoryInput {
  return { name: oldData?.name ?? "", description: oldData?.description ?? "" };
}

/**
 * One form for adding (`endpoint = categoriesApi.create`) and editing (`categoriesApi.update` + `oldData`)
 * a category (FR-12). Success opens the category's details page.
 */
export function CategoryForm({
  endpoint,
  oldData,
}: {
  endpoint: typeof categoriesApi.create | typeof categoriesApi.update;
  /** The category being edited; absent on the create page. */
  oldData?: CategoryDto;
}) {
  const t = useTranslations("categories");
  const tc = useTranslations("common");
  const router = useRouter();
  const queryClient = useQueryClient();
  const isEdit = Boolean(oldData);

  const fields: FieldConfig<CategoryInput, CreateCategoryBody>[] = [
    { type: "text", name: "name", label: t("form.name"), maxLength: 100 },
    {
      type: "textarea",
      name: "description",
      label: t("form.description"),
      rows: 4,
      maxLength: 1000,
    },
  ];

  return (
    <CustomForm
      schema={createCategorySchema}
      defaultValues={toCategoryFormValues(oldData)}
      fields={fields}
      submitEndpoint={endpoint}
      submitParams={(oldData ? { id: oldData.id } : undefined) as never}
      submitLabel={isEdit ? tc("update") : tc("create")}
      onSuccess={async (saved) => {
        await queryClient.invalidateQueries();
        toast.success(isEdit ? t("updated") : t("created"));
        router.push(`/admin/categories/${(saved as CategoryDto).id}`);
      }}
      cancel={{
        onClick: () =>
          oldData
            ? router.push(`/admin/categories/${oldData.id}`)
            : router.push("/admin/categories"),
      }}
    />
  );
}
