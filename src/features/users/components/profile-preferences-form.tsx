"use client";

import { useLocale, useTranslations } from "next-intl";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { Language } from "@/enums";
import { usePathname, useRouter } from "@/i18n/navigation";
import { usersApi } from "../client/users.api";
import { updateProfileSchema, type UpdateProfileBody, type UpdateProfileInput } from "../users.schemas";
import type { UserProfile } from "../users.types";

/** Phone + preferred language (FR-20). A language change switches the interface to that locale. */
export function ProfilePreferencesForm({ profile }: { profile: UserProfile }) {
  const t = useTranslations("profile");
  const tLanguages = useTranslations("languages");
  const tc = useTranslations("common");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  const fields: FieldConfig<UpdateProfileInput, UpdateProfileBody>[] = [
    { type: "tel", name: "phone", label: t("phone"), autoComplete: "tel", dir: "ltr" },
    {
      type: "select",
      name: "preferredLanguage",
      label: t("preferredLanguage"),
      description: t("preferredLanguageHint"),
      options: [
        { value: Language.AR, label: tLanguages("ar") },
        { value: Language.EN, label: tLanguages("en") },
      ],
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("preferencesSection")}</CardTitle>
        <CardDescription>{t("preferredLanguageHint")}</CardDescription>
      </CardHeader>
      <CardContent>
        <CustomForm
          schema={updateProfileSchema}
          defaultValues={{ phone: profile.phone ?? "", preferredLanguage: profile.preferredLanguage }}
          fields={fields}
          columns={2}
          submitEndpoint={usersApi.updateMyProfile}
          transformValues={(values) => ({ phone: values.phone, preferredLanguage: values.preferredLanguage })}
          submitLabel={tc("update")}
          onSuccess={(saved, _values, form) => {
            toast.success(t("profileSaved"));
            form.reset({ phone: saved.phone ?? "", preferredLanguage: saved.preferredLanguage });
            if (saved.preferredLanguage !== locale) {
              router.replace(pathname, { locale: saved.preferredLanguage });
            }
            router.refresh();
          }}
        />
      </CardContent>
    </Card>
  );
}
