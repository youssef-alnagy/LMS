"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { toast } from "@/components/ui/toast";
import { Language, UserRole } from "@/enums";
import { useRouter } from "@/i18n/navigation";
import { isApiError } from "@/lib/api-client";
import type { usersApi } from "../client/users.api";
import { createStaffSchema, type CreateStaffInput } from "../staff.schemas";
import type { UserProfile } from "../users.types";

/** Edit uses the create schema without the role and the initial password (they have their own actions). */
const editStaffSchema = createStaffSchema.omit({ role: true, password: true });

function toLanguage(value: string | undefined): Language {
  return value === Language.AR || value === Language.EN ? value : Language.AR;
}

/** Form values for a staff account: the record when editing, the create defaults otherwise. */
function toStaffFormValues(oldData?: UserProfile): CreateStaffInput {
  if (!oldData) {
    return {
      fullName: "",
      email: "",
      phone: "",
      preferredLanguage: Language.AR,
      role: "" as CreateStaffInput["role"],
      password: "",
    };
  }
  return {
    fullName: oldData.fullName,
    email: oldData.email,
    phone: oldData.phone ?? "",
    preferredLanguage: toLanguage(oldData.preferredLanguage),
    role: "" as CreateStaffInput["role"],
    password: "",
  };
}

/**
 * One form for creating (`endpoint = usersApi.create`) and editing (`usersApi.update` + `oldData`) a
 * staff account (FR-38). Create sets the role and the initial password (ACTIVE immediately, D-04);
 * edit changes only the profile fields (role and status keep their own confirmed actions).
 */
export function StaffForm({
  endpoint,
  oldData,
}: {
  endpoint: typeof usersApi.create | typeof usersApi.update;
  /** The account being edited; absent on the create page. */
  oldData?: UserProfile;
}) {
  const t = useTranslations("staffAccounts");
  const tc = useTranslations("common");
  const tRoles = useTranslations("roles");
  const tLanguages = useTranslations("languages");
  const router = useRouter();
  const queryClient = useQueryClient();
  const isEdit = Boolean(oldData);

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
  ];
  if (!isEdit) {
    fields.push(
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
    );
  }

  return (
    <CustomForm
      // Same fields for both modes; edit drops the role and password from the schema.
      schema={(isEdit ? editStaffSchema : createStaffSchema) as typeof createStaffSchema}
      defaultValues={toStaffFormValues(oldData)}
      fields={fields}
      columns={2}
      submitEndpoint={endpoint}
      submitParams={(oldData ? { id: oldData.id } : undefined) as never}
      submitLabel={isEdit ? tc("update") : tc("create")}
      onSuccess={async (saved) => {
        await queryClient.invalidateQueries();
        toast.success(isEdit ? t("updated") : t("created"));
        router.push(`/admin/users/${(saved as UserProfile).id}`);
      }}
      onError={(error, form) => {
        if (isApiError(error) && error.code === "EMAIL_TAKEN") {
          form.setError("email", { type: "server", message: error.message });
        }
      }}
      cancel={{
        onClick: () =>
          oldData ? router.push(`/admin/users/${oldData.id}`) : router.push("/admin/users"),
      }}
    />
  );
}
