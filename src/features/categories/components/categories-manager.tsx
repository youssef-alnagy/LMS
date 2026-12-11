"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { FeatureTable } from "@/components/table/feature-table";
import { TableLink } from "@/components/table/table-link";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { Link, useRouter } from "@/i18n/navigation";
import { useApiMutation } from "@/lib/api-client";
import { categoriesApi } from "../client/categories.api";
import type { CategoryDto } from "../categories.types";

/** Admin category list: details/create/edit are pages; delete is confirmed and guarded (FR-12). */
export function CategoriesManager() {
  const t = useTranslations("categories");
  const tc = useTranslations("common");
  const router = useRouter();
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
          cell: (c) => (
            <TableLink href={`/admin/categories/${c.id}`}>
              <span dir="auto">{c.name}</span>
            </TableLink>
          ),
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
          label: tc("edit"),
          icon: <Pencil aria-hidden="true" className="size-4" />,
          onClick: () => router.push(`/admin/categories/${category.id}/edit`),
        },
        {
          label: tc("delete"),
          icon: <Trash2 aria-hidden="true" className="size-4" />,
          destructive: true,
          confirm: {
            title: t("deleteTitle"),
            description: t("deleteDescription", { name: category.name }),
            confirmLabel: tc("delete"),
          },
          onClick: () => deleteCategory(category),
        },
      ]}
      toolbar={
        <Button asChild>
          <Link href="/admin/categories/new">
            <Plus aria-hidden="true" className="size-4" />
            {t("new")}
          </Link>
        </Button>
      }
    />
  );
}
