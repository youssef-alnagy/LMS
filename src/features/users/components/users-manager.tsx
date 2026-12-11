"use client";

import { KeyRound, Plus, UserCheck, UserX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { DateTimeText } from "@/components/shared/date-text";
import { UserStatusBadge } from "@/components/shared/status-badge";
import { FeatureTable } from "@/components/table/feature-table";
import { TableLink } from "@/components/table/table-link";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { UserRole, UserStatus } from "@/enums";
import { Link } from "@/i18n/navigation";
import { useApiMutation } from "@/lib/api-client";
import { usersApi } from "../client/users.api";
import type { UserProfile } from "../users.types";
import { ChangeRoleDialog } from "./change-role-dialog";

/**
 * Admin staff-account list (FR-38, UC-13): create, change role, activate/deactivate.
 * `currentUserId` hides self-actions; the server still rejects them (D-33).
 */
export function UsersManager({ currentUserId }: { currentUserId: number }) {
  const t = useTranslations("staffAccounts");
  const tc = useTranslations("common");
  const tRoles = useTranslations("roles");
  const tStatus = useTranslations("status.user");
  const [roleTarget, setRoleTarget] = useState<UserProfile | null>(null);
  const setStatus = useApiMutation(usersApi.setStatus, {
    invalidate: [usersApi.list, usersApi.get],
  });

  async function changeStatus(user: UserProfile, status: "ACTIVE" | "DEACTIVATED") {
    try {
      await setStatus.mutateAsync({ params: { id: user.id }, body: { status } });
      toast.success(status === UserStatus.ACTIVE ? t("activated") : t("deactivated"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tc("somethingWentWrong"));
    }
  }

  return (
    <>
      <FeatureTable<UserProfile>
        endpoint={usersApi.list}
        rowKey={(user) => user.id}
        defaultSortBy="fullName"
        searchPlaceholder={t("searchPlaceholder")}
        emptyTitle={t("emptyTitle")}
        emptyDescription={t("emptyDescription")}
        filters={[
          {
            key: "role",
            label: t("filters.role"),
            options: Object.values(UserRole).map((role) => ({ value: role, label: tRoles(role) })),
          },
          {
            key: "status",
            label: t("filters.status"),
            options: Object.values(UserStatus).map((status) => ({
              value: status,
              label: tStatus(status),
            })),
          },
        ]}
        columns={[
          {
            key: "fullName",
            header: t("columns.name"),
            sortable: true,
            cell: (user) => <TableLink href={`/admin/users/${user.id}`}>{user.fullName}</TableLink>,
          },
          {
            key: "email",
            header: t("columns.email"),
            cell: (user) => (
              <span dir="ltr" className="inline-block">
                {user.email}
              </span>
            ),
          },
          {
            key: "role",
            header: t("columns.role"),
            sortable: true,
            cell: (user) => tRoles(user.role),
          },
          {
            key: "status",
            header: t("columns.status"),
            cell: (user) => <UserStatusBadge status={user.status} />,
          },
          {
            key: "createdAt",
            header: t("columns.created"),
            sortable: true,
            cell: (user) => (
              <DateTimeText value={user.createdAt} dateOnly className="whitespace-nowrap" />
            ),
          },
        ]}
        rowActions={(user) => {
          if (user.id === currentUserId) return [];
          return [
            {
              label: t("changeRole"),
              icon: <KeyRound aria-hidden="true" className="size-4" />,
              onClick: () => setRoleTarget(user),
            },
            {
              label: t("activate"),
              icon: <UserCheck aria-hidden="true" className="size-4" />,
              hidden: user.status === UserStatus.ACTIVE,
              confirm: {
                title: t("activateTitle"),
                description: t("activateDescription", { name: user.fullName }),
                confirmLabel: t("activateConfirm"),
              },
              onClick: () => changeStatus(user, UserStatus.ACTIVE),
            },
            {
              label: t("deactivate"),
              icon: <UserX aria-hidden="true" className="size-4" />,
              hidden: user.status !== UserStatus.ACTIVE,
              destructive: true,
              confirm: {
                title: t("deactivateTitle"),
                description: t("deactivateDescription", { name: user.fullName }),
                confirmLabel: t("deactivateConfirm"),
              },
              onClick: () => changeStatus(user, UserStatus.DEACTIVATED),
            },
          ];
        }}
        toolbar={
          <Button asChild>
            <Link href="/admin/users/new">
              <Plus aria-hidden="true" className="size-4" />
              {t("new")}
            </Link>
          </Button>
        }
      />
      <ChangeRoleDialog
        user={roleTarget}
        onOpenChange={(open) => (open ? undefined : setRoleTarget(null))}
      />
    </>
  );
}
