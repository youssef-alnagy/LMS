"use client";

import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/**
 * FR-04 without e-mail (D-48): the library does not send e-mails, so a forgotten password is reset with a
 * one-time link that the library staff create after checking the member's identity.
 */
export function ForgotPasswordInfo() {
  const t = useTranslations("auth");
  return (
    <div className="flex flex-col gap-6">
      <Alert variant="info" title={t("forgot.howTitle")}>
        {t("forgot.howBody")}
      </Alert>
      <Button asChild variant="ghost">
        <Link href="/login">{t("forgot.backToLogin")}</Link>
      </Button>
    </div>
  );
}
