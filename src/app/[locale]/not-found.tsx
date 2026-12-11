import { getTranslations } from "next-intl/server";
import { StatusPage } from "@/components/layout/status-page";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default async function LocaleNotFound() {
  const t = await getTranslations("errorPages");
  return (
    <StatusPage
      code={t("notFoundCode")}
      title={t("notFoundTitle")}
      description={t("notFoundDescription")}
      actions={
        <Button asChild>
          <Link href="/">{t("goHome")}</Link>
        </Button>
      }
    />
  );
}
