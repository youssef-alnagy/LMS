"use client";

import { useTranslations } from "next-intl";
import { toast } from "@/components/ui/toast";
import { useRouter } from "@/i18n/navigation";
import { useApiMutation } from "@/lib/api-client";
import { notificationsApi } from "../client/notifications.api";
import type { NotificationDto } from "../notifications.types";

const INVALIDATE = [notificationsApi.mine, notificationsApi.unreadCount] as const;

/** Only in-app paths are followed; anything else stored in `link` is ignored. */
export function internalLink(link: string | null): string | null {
  return link && link.startsWith("/") && !link.startsWith("//") ? link : null;
}

/** Mark-read actions shared by the bell and the notifications page. */
export function useNotificationActions() {
  const t = useTranslations("notificationsUi");
  const tc = useTranslations("common");
  const router = useRouter();
  const markReadMutation = useApiMutation(notificationsApi.markRead, { invalidate: INVALIDATE });
  const markAllMutation = useApiMutation(notificationsApi.markAllRead, { invalidate: INVALIDATE });

  const failure = (error: unknown) =>
    toast.error(error instanceof Error ? error.message : tc("somethingWentWrong"));

  /** Marks the notification read (when unread) and then follows its link. A failed mark never blocks navigation. */
  async function open(notification: NotificationDto): Promise<void> {
    if (!notification.isRead) {
      try {
        await markReadMutation.mutateAsync({ params: { id: notification.id } });
      } catch (error) {
        failure(error);
      }
    }
    const target = internalLink(notification.link);
    if (target) router.push(target);
  }

  async function markAllRead(options: { silent?: boolean } = {}): Promise<boolean> {
    try {
      await markAllMutation.mutateAsync({});
      if (!options.silent) toast.success(t("markedAllRead"));
      return true;
    } catch (error) {
      failure(error);
      return false;
    }
  }

  return { open, markAllRead, pending: markReadMutation.isPending || markAllMutation.isPending };
}
