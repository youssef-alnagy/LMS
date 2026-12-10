import type { NotificationType } from "@/enums";

export interface NotificationDto {
  id: number;
  type: NotificationType;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}
