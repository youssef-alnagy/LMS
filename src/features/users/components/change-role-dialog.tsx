"use client";

import { useTranslations } from "next-intl";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { UserRole } from "@/enums";
import { useApiMutation } from "@/lib/api-client";
import { usersApi } from "../client/users.api";
import { changeRoleSchema, type ChangeRoleBody } from "../staff.schemas";
import type { UserProfile } from "../users.types";

/** Picks a new role, then asks for confirmation before PATCH /users/:id/role (FR-38, sensitive action). */
export function ChangeRoleDialog({
  user,
  onOpenChange,
}: {
  user: UserProfile | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("staffAccounts");
  const tRoles = useTranslations("roles");
  const confirm = useConfirm();
  const changeRole = useApiMutation(usersApi.changeRole, { invalidate: [usersApi.list, usersApi.get] });

  const fields: FieldConfig<ChangeRoleBody>[] = [
    {
      type: "select",
      name: "role",
      label: t("form.role"),
      options: Object.values(UserRole).map((role) => ({ value: role, label: tRoles(role) })),
    },
  ];

  async function save(values: ChangeRoleBody) {
    if (!user) return;
    if (values.role === user.role) {
      onOpenChange(false);
      return;
    }
    const ok = await confirm({
      title: t("changeRoleConfirmTitle"),
      description: t("changeRoleConfirmDescription", {
        name: user.fullName,
        from: tRoles(user.role),
        to: tRoles(values.role),
      }),
      confirmLabel: t("changeRoleConfirm"),
      destructive: true,
    });
    if (!ok) return;
    await changeRole.mutateAsync({ params: { id: user.id }, body: { role: values.role } });
    toast.success(t("roleChanged"));
    onOpenChange(false);
  }

  return (
    <Dialog open={user !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("changeRoleTitle")}</DialogTitle>
          <DialogDescription>{t("changeRoleDescription", { name: user?.fullName ?? "" })}</DialogDescription>
        </DialogHeader>
        {user ? (
          <CustomForm
            key={user.id}
            schema={changeRoleSchema}
            defaultValues={{ role: user.role }}
            fields={fields}
            onSubmit={save}
            submitLabel={t("changeRoleSubmit")}
            cancel={{ onClick: () => onOpenChange(false) }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
