"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type Tone = "default" | "danger" | "warning" | "success";

const TONE: Record<Tone, string> = {
  default: "bg-primary-soft text-primary-soft-foreground",
  danger: "bg-danger-soft text-danger-foreground",
  warning: "bg-warning-soft text-warning-foreground",
  success: "bg-success-soft text-success-foreground",
};

/** One headline number. With `href` the whole card is a link to the screen behind it. */
export function StatCard({
  icon: Icon,
  label,
  value,
  href,
  tone = "default",
  loading = false,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  href?: string;
  tone?: Tone;
  loading?: boolean;
}) {
  const body = (
    <Card className={cn("h-full", href && "hover:border-primary/50 transition-colors")}>
      <CardContent className="flex items-center gap-4 p-5">
        <span aria-hidden="true" className={cn("flex size-11 shrink-0 items-center justify-center rounded-full", TONE[tone])}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-muted-foreground text-sm">{label}</p>
          {loading ? <Skeleton className="mt-1 h-7 w-14" /> : <p className="text-2xl font-semibold tabular-nums">{value}</p>}
        </div>
      </CardContent>
    </Card>
  );
  return href ? (
    <Link href={href} className="focus-visible:ring-ring block rounded-lg focus-visible:ring-2 focus-visible:outline-none">
      {body}
    </Link>
  ) : (
    body
  );
}

/** A titled card for a list section (overdue loans, current loans…). */
export function ListCard({
  title,
  description,
  footer,
  children,
}: {
  title: string;
  description?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="space-y-4">
        {children}
        {footer ? <div className="border-border border-t pt-3 text-sm">{footer}</div> : null}
      </CardContent>
    </Card>
  );
}

export function ListSkeleton({ rows = 3, label }: { rows?: number; label: string }) {
  return (
    <div className="space-y-3" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-12 w-full" />
      ))}
    </div>
  );
}

export const dashboardLinkClass = "text-primary font-medium underline-offset-4 hover:underline";
