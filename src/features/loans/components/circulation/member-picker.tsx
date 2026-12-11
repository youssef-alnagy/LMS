"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { IdText } from "@/components/shared/id-text";
import { UserStatusBadge } from "@/components/shared/status-badge";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { UserStatus } from "@/enums";
import { membersApi } from "@/features/members/client/members.api";
import type { MemberListItem } from "@/features/members/members.types";
import { useEndpointOptions } from "@/lib/api-client/use-endpoint-options";

const MEMBER_QUERY = { sortBy: "fullName", sortOrder: "ASC" } as const;

/**
 * Server-side member search (name, email or member no.). Members who cannot borrow are listed but
 * disabled and marked with their status, so staff see why they cannot be chosen.
 */
export function MemberPicker({
  id,
  value,
  onChange,
  onlyActive = false,
  disabled,
}: {
  id?: string;
  value: string;
  onChange: (memberId: string, member: MemberListItem | undefined) => void;
  /** Disable members who are not ACTIVE (issue). Returns need every member, so it is off there. */
  onlyActive?: boolean;
  disabled?: boolean;
}) {
  const t = useTranslations("circulation.picker");
  const toOption = useCallback(
    (member: MemberListItem): ComboboxOption => ({
      value: String(member.id),
      label: member.fullName,
      description: (
        <span className="flex items-center gap-1.5">
          <span dir="ltr">{member.email}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">
            {t("memberNo")} <IdText value={member.id} />
          </span>
        </span>
      ),
      meta: <UserStatusBadge status={member.status} />,
      disabled: onlyActive && member.status !== UserStatus.ACTIVE,
    }),
    [onlyActive, t],
  );
  const combo = useEndpointOptions({ endpoint: membersApi.list, toOption, query: MEMBER_QUERY });

  return (
    <>
      <Combobox
        id={id}
        value={value}
        onValueChange={(next) => {
          const memberId = Array.isArray(next) ? "" : next;
          onChange(
            memberId,
            combo.items.find((member) => String(member.id) === memberId),
          );
        }}
        options={combo.options}
        onSearchChange={combo.onSearchChange}
        loading={combo.loading}
        errorMessage={combo.errorMessage}
        placeholder={t("memberPlaceholder")}
        searchPlaceholder={t("memberSearch")}
        emptyMessage={t("memberEmpty")}
        disabled={disabled}
        allowClear={false}
      />
    </>
  );
}
