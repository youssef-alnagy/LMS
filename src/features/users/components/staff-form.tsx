"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { toast } from "@/components/ui/toast";
import { Language, UserRole } from "@/enums";
import { useRouter } from "@/i18n/navigation";
import type { usersApi } from "../client/users.api";
import { createStaffSchema, type CreateStaffInput } from "../staff.schemas";
import type { UserProfile } from "../users.types";

/**
 * Form values for a staff account. Only the create defaults exist today (there is no staff
 * edit API); an edit mode would map the record here and pass `oldData` like the other forms.
 */
function toStaffFormValues(): CreateStaffInput {
  return {
    fullName: "",
    email: "",
    phone: "",
    preferredLanguage: Language.AR,
    role: "" as CreateStaffInput["role"],
    password: "",
  };
}

/** Admin creates a Librarian or Admin account (FR-38); it is ACTIVE immediately (D-04). */
export function StaffForm({ endpoint }: { endpoint: typeof usersApi.create }) {
  const t = useTranslations("staffAccounts");
  const tc = useTranslations("common");
  const tRoles = useTranslations("roles");
  const tLanguages = useTranslations("languages");
  const router = useRouter();
  const queryClient = useQueryClient();

  const fields: FieldConfig<CreateStaffInput, ReturnType<typeof createStaffSchema.parse>>[] = [
    {
      type: "text",
      name: "fullName",
      label: t("form.fullName"),
      maxLength: 150,
      autoComplete: "off",
    },
    { type: "email", name: "email", label: t("form.email"), maxLength: 254, autoComplete: "off" },
    { type: "tel", name: "phone", label: t("form.phone"), autoComplete: "off" },
    {
      type: "select",
      name: "preferredLanguage",
      label: t("form.preferredLanguage"),
      options: [
        { value: Language.AR, label: tLanguages("ar") },
        { value: Language.EN, label: tLanguages("en") },
      ],
    },
    {
      type: "select",
      name: "role",
      label: t("form.role"),
      placeholder: t("form.rolePlaceholder"),
      options: [UserRole.LIBRARIAN, UserRole.ADMIN].map((role) => ({
        value: role,
        label: tRoles(role),
      })),
    },
    {
      type: "password",
      name: "password",
      label: t("form.password"),
      description: t("form.passwordHint"),
      autoComplete: "new-password",
    },
  ];

  return (
    <CustomForm
      schema={createStaffSchema}
      defaultValues={toStaffFormValues()}
      fields={fields}
      columns={2}
      submitEndpoint={endpoint}
      submitLabel={tc("create")}
      onSuccess={async (saved: UserProfile) => {
        await queryClient.invalidateQueries();
        toast.success(t("created"));
        router.push(`/admin/users/${saved.id}`);
      }}
      cancel={{ onClick: () => router.push("/admin/users") }}
    />
  );
}
