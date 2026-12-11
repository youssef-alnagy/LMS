import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { UserRole } from "@/enums";
import { EditCategoryView } from "@/features/categories/components/edit-category-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function EditCategoryPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.ADMIN], `/admin/categories/${id}/edit`);
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound();
  const t = await getTranslations("categories");

  return (
    <IntlScope files={["categories"]}>
      <>
        <PageHeader title={t("editTitle")} description={t("editDescription")} />
        <EditCategoryView id={Number(id)} />
      </>
    </IntlScope>
  );
}
