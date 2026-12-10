"use client";

import { useTranslations } from "next-intl";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { authApi } from "@/features/auth/client/auth.api";
import { changePasswordFormSchema } from "@/features/auth/auth.schemas";

type PasswordFormInput = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

/** A wrong current password returns as a server validation error on `currentPassword`. */
export function ChangePasswordForm() {
  const t = useTranslations("profile");
  const tCommon = useTranslations("common");
  const revealLabels = { show: tCommon("showPassword"), hide: tCommon("hidePassword") };

  const fields: FieldConfig<PasswordFormInput>[] = [
    {
      type: "password",
      name: "currentPassword",
      label: t("currentPassword"),
      autoComplete: "current-password",
      revealLabels,
      colSpan: "full",
    },
    {
      type: "password",
      name: "newPassword",
      label: t("newPassword"),
      description: t("passwordHint"),
      autoComplete: "new-password",
      revealLabels,
    },
    {
      type: "password",
      name: "confirmPassword",
      label: t("confirmPassword"),
      autoComplete: "new-password",
      revealLabels,
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("passwordSection")}</CardTitle>
        <CardDescription>{t("passwordHint")}</CardDescription>
      </CardHeader>
      <CardContent>
        <CustomForm
          schema={changePasswordFormSchema}
          defaultValues={{ currentPassword: "", newPassword: "", confirmPassword: "" }}
          fields={fields}
          columns={2}
          submitEndpoint={authApi.changePassword}
          transformValues={({ currentPassword, newPassword }) => ({ currentPassword, newPassword })}
          submitLabel={t("changePassword")}
          resetOnSuccess
          onSuccess={() => {
            toast.success(t("passwordChanged"));
          }}
        />
      </CardContent>
    </Card>
  );
}
