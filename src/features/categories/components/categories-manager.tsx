"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FeatureTable } from "@/components/table/feature-table";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useApiMutation } from "@/lib/api-client";
import { categoriesApi } from "../client/categories.api";
import type { CategoryDto } from "../categories.types";
import { CategoryFormDialog } from "./category-form-dialog";

/** Admin category list with create/edit dialog and guarded delete (FR-12). */
export function CategoriesManager() {
  const t = useTranslations("categories");
  const tc = useTranslations("common");
  const [dialog, setDialog] = useState<{ open: boolean; category: CategoryDto | null }>({
    open: false,
    category: null,
  });
  const remove = useApiMutation(categoriesApi.remove, { invalidate: [categoriesApi.list] });

  async function deleteCategory(category: CategoryDto) {
    try {
      await remove.mutateAsync({ params: { id: category.id } });
      toast.success(t("deleted"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tc("somethingWentWrong"));
    }
  }

  return (
    <>
      <FeatureTable<CategoryDto>
        endpoint={categoriesApi.list}
        rowKey={(category) => category.id}
        searchPlaceholder={t("searchPlaceholder")}
        emptyTitle={t("emptyTitle")}
        emptyDescription={t("emptyDescription")}
        columns={[
          {
            key: "name",
            header: t("columns.name"),
            cell: (c) => <span className="font-medium">{c.name}</span>,
          },
          {
            key: "description",
            header: t("columns.description"),
            className: "max-w-md truncate text-muted-foreground",
            cell: (c) => c.description ?? "—",
          },
          {
            key: "bookCount",
            header: t("columns.bookCount"),
            align: "end",
            cell: (c) => c.bookCount,
          },
        ]}
        rowActions={(category) => [
          {
            label: t("edit"),
            icon: <Pencil aria-hidden="true" className="size-4" />,
            onClick: () => setDialog({ open: true, category }),
          },
          {
            label: t("delete"),
            icon: <Trash2 aria-hidden="true" className="size-4" />,
            destructive: true,
            confirm: {
              title: t("deleteTitle"),
              description: t("deleteDescription", { name: category.name }),
              confirmLabel: t("delete"),
            },
            onClick: () => deleteCategory(category),
          },
        ]}
        toolbar={
          <Button
            leftIcon={<Plus aria-hidden="true" className="size-4" />}
            onClick={() => setDialog({ open: true, category: null })}
          >
            {t("new")}
          </Button>
        }
      />
      <CategoryFormDialog
        open={dialog.open}
        category={dialog.category}
        onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
      />
    </>
  );
}
