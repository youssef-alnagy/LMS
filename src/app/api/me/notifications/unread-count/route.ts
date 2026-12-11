import { notificationsService } from "@/features/notifications/server/notifications.service";
import { apiHandler } from "@/lib/http/api-handler";

// Polled by the bell: passive, so it never extends the session (FR-03).
export const GET = apiHandler({ passive: true }, async ({ user }) => ({
  count: await notificationsService.unreadCount(user.id),
}));
