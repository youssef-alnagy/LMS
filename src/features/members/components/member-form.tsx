"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { toast } from "@/components/ui/toast";
import { Language } from "@/enums";
import { useRouter } from "@/i18n/navigation";
import { isApiError } from "@/lib/api-client";
import type { UserProfile } from "@/features/users/users.types";
import type { membersApi } from "../client/members.api";
import {
  createMemberSchema,
  type CreateMemberBody,
  type CreateMemberInput,
} from "../members.schemas";

/** Edit uses the create schema without the initial password (staff cannot set a member's password here). */
const editMemberSchema = createMemberSchema.omit({ password: true });

function toLanguage(value: string | undefined, fallback: Language): Language {
  return value === Language.AR || value === Language.EN ? value : fallback;
}

/** Form values for a member: the record when editing, the create defaults otherwise. */
function toMemberFormValues(oldData: UserProfile | undefined, locale: string): CreateMemberInput {
  if (!oldData) {
    return {
      fullName: "",
      email: "",
      phone: "",
      preferredLanguage: toLanguage(locale, Language.AR),
      password: "",
    };
  }
  return {
    fullName: oldData.fullName,
    email: oldData.email,
    phone: oldData.phone ?? "",
    preferredLanguage: toLanguage(oldData.preferredLanguage, Language.AR),
    password: "",
  };
}

/**
 * One form for registering (`endpoint = membersApi.create`) and editing (`membersApi.update` + `oldData`)
 * a member (FR-18). Success opens the member's profile.
 */
export function MemberForm({
  endpoint,
  oldData,
}: {
  endpoint: typeof membersApi.create | typeof membersApi.update;
  /** The member being edited; absent on the create page. */
  oldData?: UserProfile;
}) {
  const t = useTranslations("members");
  const tc = useTranslations("common");
  const tLanguages = useTranslations("languages");
  const locale = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();
  const isEdit = Boolean(oldData);

  const fields: FieldConfig<CreateMemberInput, CreateMemberBody>[] = [
    {
      type: "text",
      name: "fullName",
      label: t("form.fullName"),
      maxLength: 150,
      autoComplete: "off",
    },
    { type: "email", name: "email", label: t("form.email"), autoComplete: "off", maxLength: 254 },
    { type: "tel", name: "phone", label: t("form.phone"), autoComplete: "off" },
    {
      type: "select",
      name: "preferredLanguage",
      label: t("form.preferredLanguage"),
      description: t("form.preferredLanguageHint"),
      options: [
        { value: Language.AR, label: tLanguages("ar") },
        { value: Language.EN, label: tLanguages("en") },
      ],
    },
  ];
  if (!isEdit) {
    fields.push({
      type: "password",
      name: "password",
      label: t("form.password"),
      description: t("form.passwordHint"),
      autoComplete: "new-password",
      colSpan: "full",
    });
  }

  return (
    <CustomForm
      // Same fields for both modes; only the password (create-only) differs in the schema.
      schema={(isEdit ? editMemberSchema : createMemberSchema) as typeof createMemberSchema}
      defaultValues={toMemberFormValues(oldData, locale)}
      fields={fields}
      columns={2}
      submitEndpoint={endpoint}
      submitParams={(oldData ? { id: oldData.id } : undefined) as never}
      submitLabel={isEdit ? tc("update") : tc("create")}
      onSuccess={async (saved) => {
        await queryClient.invalidateQueries();
        toast.success(isEdit ? t("updated") : t("created"));
        router.push(`/staff/members/${(saved as UserProfile).id}`);
      }}
      onError={(error, form) => {
        if (isApiError(error) && error.code === "EMAIL_TAKEN") {
          form.setError("email", { type: "server", message: error.message });
        }
      }}
      cancel={{
        onClick: () =>
          oldData ? router.push(`/staff/members/${oldData.id}`) : router.push("/staff/members"),
      }}
    />
  );
}
