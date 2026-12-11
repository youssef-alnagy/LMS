import { notificationsService } from "@/features/notifications/server/notifications.service";
import { apiHandler, noContent } from "@/lib/http/api-handler";

export const POST = apiHandler({}, async ({ user }) => {
  await notificationsService.markAllRead(user.id);
  return noContent();
});
