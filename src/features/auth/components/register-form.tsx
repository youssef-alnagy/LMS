"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { Language } from "@/enums";
import { Link } from "@/i18n/navigation";
import { registerFormSchema, type RegisterBody } from "../auth.schemas";
import { authApi } from "../client/auth.api";


export function RegisterForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="success" title={t("register.successTitle")}>
          {t("register.successBody")}
        </Alert>
        <Button asChild>
          <Link href="/login">{t("register.successAction")}</Link>
        </Button>
      </div>
    );
  }

  const fields: FieldConfig<z.input<typeof registerFormSchema>, z.output<typeof registerFormSchema>>[] = [
    { type: "text", name: "fullName", label: t("fields.fullName"), autoComplete: "name" },
    { type: "email", name: "email", label: t("fields.email"), autoComplete: "email" },
    {
      type: "password",
      name: "password",
      label: t("fields.password"),
      description: t("fields.passwordHint"),
      autoComplete: "new-password",
    },
    { type: "password", name: "confirmPassword", label: t("fields.confirmPassword"), autoComplete: "new-password" },
    { type: "tel", name: "phone", label: t("fields.phone"), autoComplete: "tel" },
    {
      type: "select",
      name: "preferredLanguage",
      label: t("fields.preferredLanguage"),
      options: [
        { value: Language.AR, label: t("fields.languageAr") },
        { value: Language.EN, label: t("fields.languageEn") },
      ],
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <CustomForm
        schema={registerFormSchema}
        defaultValues={{
          fullName: "",
          email: "",
          password: "",
          confirmPassword: "",
          phone: "",
          preferredLanguage: locale === "en" ? Language.EN : Language.AR,
        }}
        fields={fields}
        submitEndpoint={authApi.register}
        transformValues={(values): RegisterBody => ({
          fullName: values.fullName,
          email: values.email,
          password: values.password,
          phone: values.phone,
          preferredLanguage: values.preferredLanguage,
        })}
        submitLabel={t("register.submit")}
        actionsAlign="start"
        className="[&_[type=submit]]:w-full"
        onSuccess={() => setDone(true)}
      />
      <p className="text-center text-sm text-muted-foreground">
        {t("register.hasAccount")}{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          {t("register.loginLink")}
        </Link>
      </p>
    </div>
  );
}
