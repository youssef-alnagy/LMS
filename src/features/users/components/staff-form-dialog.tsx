"use client";

import { useTranslations } from "next-intl";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { Language, UserRole } from "@/enums";
import { useApiMutation } from "@/lib/api-client";
import { usersApi } from "../client/users.api";
import { createStaffSchema, type CreateStaffBody, type CreateStaffInput } from "../staff.schemas";

/** Admin creates a Librarian or Admin account (FR-38); it is ACTIVE immediately (D-04). */
export function StaffFormDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("staffAccounts");
  const tc = useTranslations("common");
  const tRoles = useTranslations("roles");
  const tLanguages = useTranslations("languages");
  const create = useApiMutation(usersApi.create, { invalidate: [usersApi.list] });

  const fields: FieldConfig<CreateStaffInput, CreateStaffBody>[] = [
    { type: "text", name: "fullName", label: t("form.fullName"), maxLength: 150, autoComplete: "off" },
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
      options: [UserRole.LIBRARIAN, UserRole.ADMIN].map((role) => ({ value: role, label: tRoles(role) })),
    },
    {
      type: "password",
      name: "password",
      label: t("form.password"),
      description: t("form.passwordHint"),
      autoComplete: "new-password",
    },
  ];

  async function save(values: CreateStaffBody) {
    await create.mutateAsync({ body: values });
    toast.success(t("created"));
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("newTitle")}</DialogTitle>
          <DialogDescription>{t("newDescription")}</DialogDescription>
        </DialogHeader>
        {/* Mounted only while open so every opening starts with an empty form. */}
        {open ? (
          <CustomForm
            schema={createStaffSchema}
            defaultValues={{
              fullName: "",
              email: "",
              phone: "",
              preferredLanguage: Language.AR,
              role: "" as CreateStaffInput["role"],
              password: "",
            }}
            fields={fields}
            columns={2}
            onSubmit={save}
            submitLabel={tc("create")}
            cancel={{ onClick: () => onOpenChange(false) }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
