import { endpoint } from "@/lib/api-client";
import type { PaginatedResponse } from "@/types/api";
import type { MyNotificationsQuery } from "../notifications.schemas";
import type { NotificationDto } from "../notifications.types";

export const notificationsApi = {
  mine: endpoint<{ query: MyNotificationsQuery; response: PaginatedResponse<NotificationDto> }>(
    "GET",
    "/me/notifications",
  ),
  /** Passive: polling it never extends the session (API_DESIGN §10). */
  unreadCount: endpoint<{ response: { count: number } }>("GET", "/me/notifications/unread-count"),
  markRead: endpoint<{ params: { id: number }; response: void }>("POST", "/me/notifications/:id/read"),
  markAllRead: endpoint<{ response: void }>("POST", "/me/notifications/read-all"),
};
