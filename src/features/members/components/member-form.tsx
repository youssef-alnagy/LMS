"use client";

import { useLocale, useTranslations } from "next-intl";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { toast } from "@/components/ui/toast";
import { Language } from "@/enums";
import { useRouter } from "@/i18n/navigation";
import { isApiError, useApiMutation } from "@/lib/api-client";
import { membersApi } from "../client/members.api";
import { createMemberSchema, type CreateMemberBody, type CreateMemberInput } from "../members.schemas";
import type { UserProfile } from "@/features/users/users.types";

/** Edit form: the create schema without the initial password (staff cannot set a member's password here). */
const editMemberSchema = createMemberSchema.omit({ password: true });
type EditMemberInput = Omit<CreateMemberInput, "password">;
type EditMemberBody = Omit<CreateMemberBody, "password">;

function toLanguage(value: string | undefined, fallback: Language): Language {
  return value === Language.AR || value === Language.EN ? value : fallback;
}

/** Creates (no `member`) or edits a member (FR-18); success goes to the member's profile. */
export function MemberForm({ member }: { member?: UserProfile }) {
  const t = useTranslations("members");
  const tc = useTranslations("common");
  const tLanguages = useTranslations("languages");
  const locale = useLocale();
  const router = useRouter();
  const create = useApiMutation(membersApi.create, { invalidate: [membersApi.list] });
  const update = useApiMutation(membersApi.update, { invalidate: [membersApi.list, membersApi.get] });

  const languageOptions = [
    { value: Language.AR, label: tLanguages("ar") },
    { value: Language.EN, label: tLanguages("en") },
  ];

  const baseFields: FieldConfig<CreateMemberInput, CreateMemberBody>[] = [
    { type: "text", name: "fullName", label: t("form.fullName"), maxLength: 150, autoComplete: "off" },
    { type: "email", name: "email", label: t("form.email"), autoComplete: "off", maxLength: 254 },
    { type: "tel", name: "phone", label: t("form.phone"), autoComplete: "off" },
    {
      type: "select",
      name: "preferredLanguage",
      label: t("form.preferredLanguage"),
      description: t("form.preferredLanguageHint"),
      options: languageOptions,
    },
  ];

  function reportEmailTaken(error: unknown, setError: (message: string) => void) {
    if (isApiError(error) && error.code === "EMAIL_TAKEN") setError(error.message);
  }

  async function saveCreated(values: CreateMemberBody) {
    const saved = await create.mutateAsync({ body: values });
    toast.success(t("created"));
    router.push(`/staff/members/${saved.id}`);
  }

  async function saveEdited(values: EditMemberBody) {
    if (!member) return;
    await update.mutateAsync({ params: { id: member.id }, body: values });
    toast.success(t("updated"));
    router.push(`/staff/members/${member.id}`);
  }

  if (member) {
    const editFields = baseFields as FieldConfig<EditMemberInput, EditMemberBody>[];
    return (
      <CustomForm
        schema={editMemberSchema}
        defaultValues={{
          fullName: member.fullName,
          email: member.email,
          phone: member.phone ?? "",
          preferredLanguage: member.preferredLanguage,
        }}
        fields={editFields}
        columns={2}
        onSubmit={saveEdited}
        onError={(error, form) =>
          reportEmailTaken(error, (message) => form.setError("email", { type: "server", message }))
        }
        submitLabel={tc("update")}
        cancel={{ onClick: () => router.push(`/staff/members/${member.id}`) }}
      />
    );
  }

  return (
    <CustomForm
      schema={createMemberSchema}
      defaultValues={{
        fullName: "",
        email: "",
        phone: "",
        preferredLanguage: toLanguage(locale, Language.AR),
        password: "",
      }}
      fields={[
        ...baseFields,
        {
          type: "password",
          name: "password",
          label: t("form.password"),
          description: t("form.passwordHint"),
          autoComplete: "new-password",
          colSpan: "full",
        },
      ]}
      columns={2}
      onSubmit={saveCreated}
      onError={(error, form) =>
        reportEmailTaken(error, (message) => form.setError("email", { type: "server", message }))
      }
      submitLabel={tc("create")}
      cancel={{ onClick: () => router.push("/staff/members") }}
    />
  );
}
