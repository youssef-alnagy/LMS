import { Banknote, BookCopy, BookMarked, BookOpenCheck, Clock, type LucideIcon } from "lucide-react";
import { NotificationType } from "@/enums";
import { cn } from "@/lib/utils";

const ICONS: Record<NotificationType, LucideIcon> = {
  LOAN_ISSUED: BookCopy,
  LOAN_DUE_SOON: Clock,
  LOAN_OVERDUE: BookOpenCheck,
  RESERVATION_READY: BookMarked,
  FINE_CREATED: Banknote,
};

const TONES: Record<NotificationType, string> = {
  LOAN_ISSUED: "bg-info-soft text-info-foreground",
  LOAN_DUE_SOON: "bg-warning-soft text-warning-foreground",
  LOAN_OVERDUE: "bg-danger-soft text-danger-foreground",
  RESERVATION_READY: "bg-success-soft text-success-foreground",
  FINE_CREATED: "bg-danger-soft text-danger-foreground",
};

/** Decorative icon for a notification type (the message text carries the meaning). */
export function NotificationIcon({ type, className }: { type: NotificationType; className?: string }) {
  const Icon = ICONS[type] ?? BookCopy;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full",
        TONES[type] ?? "bg-surface-sunken text-muted-foreground",
        className,
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}
