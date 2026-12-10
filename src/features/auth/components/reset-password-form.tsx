"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { Link } from "@/i18n/navigation";
import { resetPasswordFormSchema, type ResetPasswordBody } from "../auth.schemas";
import { authApi } from "../client/auth.api";

type ResetValues = { token: string; newPassword: string; confirmPassword: string };

export function ResetPasswordForm({ token }: { token?: string }) {
  const t = useTranslations("auth");
  const [done, setDone] = useState(false);

  if (!token) {
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="warning" title={t("reset.missingTokenTitle")}>
          {t("reset.missingTokenBody")}
        </Alert>
        <Button asChild>
          <Link href="/forgot-password">{t("reset.requestNew")}</Link>
        </Button>
      </div>
    );
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="success" title={t("reset.successTitle")}>
          {t("reset.successBody")}
        </Alert>
        <Button asChild>
          <Link href="/login">{t("reset.successAction")}</Link>
        </Button>
      </div>
    );
  }

  const fields: FieldConfig<ResetValues>[] = [
    {
      type: "password",
      name: "newPassword",
      label: t("fields.newPassword"),
      description: t("fields.passwordHint"),
      autoComplete: "new-password",
    },
    { type: "password", name: "confirmPassword", label: t("fields.confirmPassword"), autoComplete: "new-password" },
  ];

  return (
    <CustomForm
      schema={resetPasswordFormSchema}
      defaultValues={{ token, newPassword: "", confirmPassword: "" }}
      fields={fields}
      submitEndpoint={authApi.resetPassword}
      transformValues={(values): ResetPasswordBody => ({ token: values.token, newPassword: values.newPassword })}
      submitLabel={t("reset.submit")}
      actionsAlign="start"
      className="[&_[type=submit]]:w-full"
      onSuccess={() => setDone(true)}
    />
  );
}
