"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CustomForm } from "@/components/forms/custom-form";
import { Link } from "@/i18n/navigation";
import { forgotPasswordSchema } from "../auth.schemas";
import { authApi } from "../client/auth.api";

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const [sent, setSent] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      {sent ? (
        <Alert variant="success" title={t("forgot.sentTitle")}>
          {t("forgot.sentBody")}
        </Alert>
      ) : (
        <CustomForm
          schema={forgotPasswordSchema}
          defaultValues={{ email: "" }}
          fields={[{ type: "email", name: "email", label: t("fields.email"), autoComplete: "email" }]}
          submitEndpoint={authApi.forgotPassword}
          submitLabel={t("forgot.submit")}
          actionsAlign="start"
          className="[&_[type=submit]]:w-full"
          onSuccess={() => setSent(true)}
        />
      )}
      <Button asChild variant="ghost">
        <Link href="/login">{t("forgot.backToLogin")}</Link>
      </Button>
    </div>
  );
}
