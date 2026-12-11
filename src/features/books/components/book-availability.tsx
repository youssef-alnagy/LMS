import { Archive, CircleCheck, Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

interface AvailabilityBook {
  isAvailable: boolean;
  archived: boolean;
  availableCopies: number;
  totalCopies: number;
}

/** Availability as icon + text (never colour alone): "Available · 3 of 5 copies" / "All copies on loan". */
export function BookAvailability({
  book,
  compact = false,
  className,
}: {
  book: AvailabilityBook;
  /** Short wording without copy counts, for narrow cards. */
  compact?: boolean;
  className?: string;
}) {
  const t = useTranslations("catalogue.availabilityText");
  const state = book.archived ? "archived" : book.isAvailable ? "available" : "unavailable";
  const Icon = state === "archived" ? Archive : state === "available" ? CircleCheck : Clock;
  return (
    <p
      className={cn(
        "flex items-start gap-1.5 text-xs font-medium",
        state === "available" && "text-success-foreground",
        state === "unavailable" && "text-warning-foreground",
        state === "archived" && "text-muted-foreground",
        className,
      )}
    >
      <Icon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
      <span>{t(compact ? `${state}Short` : state, { available: book.availableCopies, total: book.totalCopies })}</span>
    </p>
  );
}
