"use client";

import { useTranslations } from "next-intl";
import type { z } from "zod";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useApiMutation } from "@/lib/api-client";
import { categoriesApi } from "../client/categories.api";
import { createCategorySchema, type CreateCategoryBody } from "../categories.schemas";
import type { CategoryDto } from "../categories.types";

/** Create (no `category`) or edit a category in a dialog. */
export function CategoryFormDialog({
  open,
  category,
  onOpenChange,
}: {
  open: boolean;
  category: CategoryDto | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("categories");
  const tc = useTranslations("common");
  const create = useApiMutation(categoriesApi.create, { invalidate: [categoriesApi.list] });
  const update = useApiMutation(categoriesApi.update, { invalidate: [categoriesApi.list] });

  const fields: FieldConfig<z.input<typeof createCategorySchema>, CreateCategoryBody>[] = [
    { type: "text", name: "name", label: t("form.name"), maxLength: 100 },
    {
      type: "textarea",
      name: "description",
      label: t("form.description"),
      rows: 4,
      maxLength: 1000,
    },
  ];

  async function save(values: CreateCategoryBody) {
    if (category) {
      await update.mutateAsync({ params: { id: category.id }, body: values });
      toast.success(t("updated"));
    } else {
      await create.mutateAsync({ body: values });
      toast.success(t("created"));
    }
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{category ? t("editTitle") : t("newTitle")}</DialogTitle>
        </DialogHeader>
        <CustomForm
          key={category?.id ?? "new"}
          schema={createCategorySchema}
          defaultValues={{ name: category?.name ?? "", description: category?.description ?? "" }}
          fields={fields}
          onSubmit={save}
          submitLabel={category ? tc("update") : tc("create")}
          cancel={{ onClick: () => onOpenChange(false) }}
        />
      </DialogContent>
    </Dialog>
  );
}
