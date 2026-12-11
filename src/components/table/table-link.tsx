import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * The primary identifying value of a row (book title, member name…) rendered as a link to the
 * entity's detail page. Use it in the first meaningful column instead of a "View" row action.
 */
export function TableLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      dir="auto"
      onClick={(event) => event.stopPropagation()}
      className={cn(
        "font-medium text-link underline-offset-4 transition-colors hover:text-link-hover hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {children}
    </Link>
  );
}
