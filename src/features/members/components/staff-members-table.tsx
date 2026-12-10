"use client";

import { Eye, Pencil, Plus, ShieldCheck, ShieldOff, UserCheck, UserX } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { DateTimeText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import { MoneyText } from "@/components/shared/money-text";
import { UserStatusBadge } from "@/components/shared/status-badge";
import { FeatureTable } from "@/components/table/feature-table";
import { Button } from "@/components/ui/button";
import { UserStatus } from "@/enums";
import { Link, useRouter } from "@/i18n/navigation";
import { membersApi } from "../client/members.api";
import {
  memberStatusActions,
  useMemberStatusChange,
  type MemberStatusActionKind,
} from "../hooks/use-member-status-change";
import type { MemberListItem } from "../members.types";

const STATUS_ICON: Record<MemberStatusActionKind, ReactNode> = {
  approve: <UserCheck aria-hidden="true" className="size-4" />,
  reactivate: <ShieldCheck aria-hidden="true" className="size-4" />,
  suspend: <ShieldOff aria-hidden="true" className="size-4" />,
  reject: <UserX aria-hidden="true" className="size-4" />,
  deactivate: <UserX aria-hidden="true" className="size-4" />,
};

/** Staff member list (FR-18, FR-19): search, status filter (also `?status=PENDING`), status actions. */
export function StaffMembersTable() {
  const t = useTranslations("members");
  const tStatus = useTranslations("status.user");
  const router = useRouter();
  const { confirmOptions, applyStatus } = useMemberStatusChange();

  return (
    <FeatureTable<MemberListItem>
      endpoint={membersApi.list}
      rowKey={(member) => member.id}
      defaultSortBy="fullName"
      searchPlaceholder={t("searchPlaceholder")}
      emptyTitle={t("emptyTitle")}
      emptyDescription={t("emptyDescription")}
      filters={[
        {
          key: "status",
          label: t("filters.status"),
          options: Object.values(UserStatus).map((status) => ({ value: status, label: tStatus(status) })),
        },
      ]}
      columns={[
        {
          key: "id",
          header: t("columns.id"),
          sortable: true,
          cell: (member) => <IdText value={member.id} />,
        },
        {
          key: "fullName",
          header: t("columns.name"),
          sortable: true,
          cell: (member) => (
            <Link
              href={`/staff/members/${member.id}`}
              className="text-primary font-medium underline-offset-4 hover:underline"
            >
              {member.fullName}
            </Link>
          ),
        },
        {
          key: "email",
          header: t("columns.email"),
          cell: (member) => (
            <span dir="ltr" className="inline-block">
              {member.email}
            </span>
          ),
        },
        {
          key: "phone",
          header: t("columns.phone"),
          cell: (member) =>
            member.phone ? (
              <span dir="ltr" className="inline-block">
                {member.phone}
              </span>
            ) : (
              "—"
            ),
        },
        {
          key: "status",
          header: t("columns.status"),
          cell: (member) => <UserStatusBadge status={member.status} />,
        },
        {
          key: "activeLoans",
          header: t("columns.activeLoans"),
          align: "end",
          cell: (member) => <span className="tabular-nums">{member.activeLoans}</span>,
        },
        {
          key: "unpaidFinesTotal",
          header: t("columns.unpaidFines"),
          align: "end",
          cell: (member) => <MoneyText amount={member.unpaidFinesTotal} />,
        },
        {
          key: "createdAt",
          header: t("columns.joined"),
          sortable: true,
          cell: (member) => <DateTimeText value={member.createdAt} />,
        },
      ]}
      rowActions={(member) => [
        {
          label: t("view"),
          icon: <Eye aria-hidden="true" className="size-4" />,
          onClick: () => router.push(`/staff/members/${member.id}`),
        },
        {
          label: t("edit"),
          icon: <Pencil aria-hidden="true" className="size-4" />,
          onClick: () => router.push(`/staff/members/${member.id}/edit`),
        },
        ...memberStatusActions(member.status).map((action) => ({
          label: t(`statusActions.${action.kind}.label`),
          icon: STATUS_ICON[action.kind],
          destructive: action.destructive,
          confirm: confirmOptions(member, action),
          onClick: async () => {
            await applyStatus(member, action);
          },
        })),
      ]}
      toolbar={
        <Button asChild>
          <Link href="/staff/members/new">
            <Plus aria-hidden="true" className="size-4" />
            {t("new")}
          </Link>
        </Button>
      }
    />
  );
}
