"use client";

import { useTranslations } from "next-intl";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import { UserStatus } from "@/enums";
import { useApiMutation } from "@/lib/api-client";
import { membersApi } from "../client/members.api";
import { allowedMemberStatuses, cancelsReservations } from "../members.rules";
import type { MemberListItem } from "../members.types";

type StatusTarget = "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
export type MemberStatusActionKind = "approve" | "reject" | "reactivate" | "suspend" | "deactivate";

/** Which labelled action moves a member from one status to another (state machine in members.rules). */
export function memberStatusActionKind(from: UserStatus, to: StatusTarget): MemberStatusActionKind {
  if (to === UserStatus.SUSPENDED) return "suspend";
  if (to === UserStatus.DEACTIVATED) return from === UserStatus.PENDING ? "reject" : "deactivate";
  return from === UserStatus.PENDING ? "approve" : "reactivate";
}

export interface MemberStatusAction {
  kind: MemberStatusActionKind;
  target: StatusTarget;
  destructive: boolean;
}

/** Actions offered for a member's current status, in display order (Approve/Reactivate first). */
export function memberStatusActions(from: UserStatus): MemberStatusAction[] {
  const order: StatusTarget[] = [UserStatus.ACTIVE, UserStatus.SUSPENDED, UserStatus.DEACTIVATED];
  return order
    .filter((target) => allowedMemberStatuses(from).includes(target))
    .map((target) => ({
      kind: memberStatusActionKind(from, target),
      target,
      destructive: cancelsReservations(target),
    }));
}

type MemberRef = Pick<MemberListItem, "id" | "fullName" | "status">;

/**
 * Status changes for a member (FR-19). Every change is confirmed: `changeStatus` opens the confirm
 * dialog itself (profile buttons); `confirmOptions` + `applyStatus` let a table row action show the
 * same dialog through DataTable. Suspend/reject/deactivate are destructive because they cancel open
 * reservations (D-32).
 */
export function useMemberStatusChange() {
  const t = useTranslations("members.statusActions");
  const tc = useTranslations("common");
  const confirm = useConfirm();
  const mutation = useApiMutation(membersApi.setStatus, {
    invalidate: [membersApi.list, membersApi.get],
  });

  function confirmOptions(member: MemberRef, action: MemberStatusAction) {
    return {
      title: t(`${action.kind}.title`),
      description: t(`${action.kind}.description`, { name: member.fullName }),
      confirmLabel: t(`${action.kind}.confirm`),
    };
  }

  async function applyStatus(member: MemberRef, action: MemberStatusAction): Promise<boolean> {
    try {
      await mutation.mutateAsync({ params: { id: member.id }, body: { status: action.target } });
      toast.success(t(`${action.kind}.success`));
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tc("somethingWentWrong"));
      return false;
    }
  }

  async function changeStatus(member: MemberRef, action: MemberStatusAction): Promise<boolean> {
    const ok = await confirm({ ...confirmOptions(member, action), destructive: action.destructive });
    return ok ? applyStatus(member, action) : false;
  }

  return { changeStatus, confirmOptions, applyStatus, pending: mutation.isPending };
}
