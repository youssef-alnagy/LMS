"use client";

import { KeyRound, UserCheck, UserX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import { UserStatus } from "@/enums";
import { useApiMutation } from "@/lib/api-client";
import { usersApi } from "../client/users.api";
import type { UserProfile } from "../users.types";
import { ChangeRoleDialog } from "./change-role-dialog";

/**
 * Role / activation actions for one account on its details page. Same rules as the list: the
 * server rejects self-changes and removing the last active Admin (D-33); self-actions are hidden here.
 */
export function AccountActions({
  user,
  currentUserId,
  roleOnly = false,
}: {
  user: UserProfile;
  currentUserId: number;
  /** Members manage their status on the member profile itself, so only the role action is added there. */
  roleOnly?: boolean;
}) {
  const t = useTranslations("staffAccounts");
  const tc = useTranslations("common");
  const confirm = useConfirm();
  const [roleOpen, setRoleOpen] = useState(false);
  const setStatus = useApiMutation(usersApi.setStatus, {
    invalidate: [usersApi.list, usersApi.get],
  });

  if (user.id === currentUserId) return null;
  const active = user.status === UserStatus.ACTIVE;

  async function toggleStatus() {
    const ok = await confirm({
      title: active ? t("deactivateTitle") : t("activateTitle"),
      description: active
        ? t("deactivateDescription", { name: user.fullName })
        : t("activateDescription", { name: user.fullName }),
      confirmLabel: active ? t("deactivateConfirm") : t("activateConfirm"),
      destructive: active,
    });
    if (!ok) return;
    try {
      await setStatus.mutateAsync({
        params: { id: user.id },
        body: { status: active ? UserStatus.DEACTIVATED : UserStatus.ACTIVE },
      });
      toast.success(active ? t("deactivated") : t("activated"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tc("somethingWentWrong"));
    }
  }

  return (
    <>
      <Button
        variant="outline"
        leftIcon={<KeyRound aria-hidden="true" className="size-4" />}
        onClick={() => setRoleOpen(true)}
      >
        {t("changeRole")}
      </Button>
      {roleOnly ? null : (
        <Button
          variant={active ? "danger" : "primary"}
          disabled={setStatus.isPending}
          leftIcon={
            active ? (
              <UserX aria-hidden="true" className="size-4" />
            ) : (
              <UserCheck aria-hidden="true" className="size-4" />
            )
          }
          onClick={() => void toggleStatus()}
        >
          {active ? t("deactivate") : t("activate")}
        </Button>
      )}
      <ChangeRoleDialog user={roleOpen ? user : null} onOpenChange={setRoleOpen} />
    </>
  );
}
