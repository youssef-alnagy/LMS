import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { UserRole } from "@/enums";
import { categoriesApi } from "@/features/categories/client/categories.api";
import { CategoryForm } from "@/features/categories/components/category-form";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function NewCategoryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.ADMIN], "/admin/categories/new");
  const t = await getTranslations("categories");

  return (
    <IntlScope files={["categories"]}>
      <>
        <PageHeader title={t("newTitle")} description={t("newDescription")} />
        <CategoryForm endpoint={categoriesApi.create} />
      </>
    </IntlScope>
  );
}
