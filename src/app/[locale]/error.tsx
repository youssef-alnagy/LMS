"use client";

import { useTranslations } from "next-intl";
import { StatusPage } from "@/components/layout/status-page";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function LocaleError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("errorPages");
  return (
    <StatusPage
      title={t("errorTitle")}
      description={t("errorDescription")}
      detail={error.digest ? t("errorReference", { digest: error.digest }) : undefined}
      actions={
        <>
          <Button onClick={reset}>{t("tryAgain")}</Button>
          <Button asChild variant="outline">
            <Link href="/">{t("goHome")}</Link>
          </Button>
        </>
      }
    />
  );
}
