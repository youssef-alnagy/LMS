import { BookOpen } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Logo + application name, linking to the public home. */
export function Brand({ className, href = "/" }: { className?: string; href?: string }) {
  const t = useTranslations("app");
  return (
    <Link
      href={href}
      className={cn(
        "focus-visible:ring-ring inline-flex items-center gap-3 rounded-md focus-visible:ring-2 focus-visible:outline-none",
        className,
      )}
    >
      <span className="bg-primary text-primary-foreground flex size-9 shrink-0 items-center justify-center rounded-lg">
        <BookOpen className="size-5" aria-hidden />
      </span>
      <span className="text-foreground truncate text-base font-semibold">{t("shortName")}</span>
    </Link>
  );
}
