"use client";

import { ArrowRight, type LucideIcon } from "lucide-react";
import { useTimeZone } from "next-intl";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { calendarDateIn } from "@/lib/dates";
import { cn } from "@/lib/utils";

export type Tone = "default" | "danger" | "warning";

const CHIP: Record<Tone, string> = {
  default: "bg-surface-sunken text-muted-foreground",
  danger: "bg-danger-soft text-danger-foreground",
  warning: "bg-warning-soft text-warning-foreground",
};
const VALUE: Record<Tone, string> = {
  default: "text-foreground",
  danger: "text-danger-foreground",
  warning: "text-warning-foreground",
};

export const dashboardLinkClass = "font-medium underline-offset-4 hover:text-primary hover:underline";

/** Today's calendar date in the library timezone (for "N days overdue"). */
export function useLibraryToday(): string {
  const timeZone = useTimeZone() ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  return calendarDateIn(timeZone);
}

/**
 * One headline number: label, value and a single context line. The whole tile links to the list
 * behind it. `tone` colours the icon and number (pass a non-default tone only when the value is > 0).
 */
export function MetricTile({
  icon: Icon,
  label,
  value,
  context,
  href,
  tone = "default",
  loading = false,
  className,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  context: ReactNode;
  href: string;
  tone?: Tone;
  loading?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group border-border bg-surface shadow-card h-full hover:border-primary/40 focus-visible:ring-ring block min-w-0 rounded-lg border p-4 transition-colors focus-visible:ring-2 focus-visible:outline-none",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-muted-foreground text-sm leading-snug">{label}</p>
        <span aria-hidden="true" className={cn("flex size-7 shrink-0 items-center justify-center rounded-md", CHIP[tone])}>
          <Icon className="size-4" />
        </span>
      </div>
      {loading ? (
        <>
          <Skeleton className="mt-2 h-8 w-16" />
          <Skeleton className="mt-2 h-4 w-28" />
        </>
      ) : (
        <>
          <p className={cn("mt-1 text-2xl leading-tight font-semibold tabular-nums", VALUE[tone])}>{value}</p>
          <p className="text-muted-foreground mt-0.5 text-xs leading-snug">{context}</p>
        </>
      )}
    </Link>
  );
}

/** A titled block of the dashboard: header row (title, count, "view all") over a divided list. */
export function Panel({
  title,
  count,
  viewAll,
  children,
  className,
}: {
  title: string;
  count?: number;
  viewAll?: { href: string; label: string };
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="border-border flex items-center justify-between gap-3 border-b px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          {title}
          {count !== undefined && count > 0 ? (
            <span className="bg-surface-sunken text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium tabular-nums">{count}</span>
          ) : null}
        </h2>
        {viewAll ? <ViewAll href={viewAll.href} label={viewAll.label} /> : null}
      </div>
      {children}
    </Card>
  );
}

/** A group inside a Panel (e.g. "Overdue loans" within "Needs attention"). */
export function PanelGroup({
  title,
  count,
  viewAll,
  children,
}: {
  title: string;
  count: number;
  viewAll?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="border-border border-b last:border-b-0">
      <div className="bg-surface-muted flex items-center justify-between gap-3 px-4 py-2">
        <h3 className="text-muted-foreground flex items-center gap-2 text-xs font-semibold tracking-wide uppercase">
          {title}
          {count > 0 ? <span className="text-foreground tabular-nums">{count}</span> : null}
        </h3>
        {viewAll && count > 0 ? <ViewAll href={viewAll.href} label={viewAll.label} /> : null}
      </div>
      {children}
    </section>
  );
}

export function ViewAll({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="text-primary inline-flex items-center gap-1 text-xs font-medium underline-offset-4 hover:underline">
      {label}
      <ArrowRight aria-hidden="true" className="size-3.5 rtl:rotate-180" />
    </Link>
  );
}

/** Divided rows. Use `<li className={ROW}>` for each. */
export function RowList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul aria-label={label} className="divide-border divide-y">
      {children}
    </ul>
  );
}
export const ROW = "flex items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5";

export function EmptyLine({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground px-4 py-3 text-sm">{children}</p>;
}

export function ListSkeleton({ rows = 3, label }: { rows?: number; label: string }) {
  return (
    <div className="divide-border divide-y" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="space-y-1.5 px-4 py-3">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      ))}
    </div>
  );
}

/** A section's inline error with its own retry. */
export function SectionError({ title, onRetry }: { title: string; onRetry: () => void }) {
  return <ErrorState className="px-4 py-6" title={title} onRetry={onRetry} />;
}
