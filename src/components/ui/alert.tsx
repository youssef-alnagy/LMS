import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  info: { box: "border-info/30 bg-info-soft text-info-foreground", Icon: Info },
  success: { box: "border-success/30 bg-success-soft text-success-foreground", Icon: CheckCircle2 },
  warning: { box: "border-warning/40 bg-warning-soft text-warning-foreground", Icon: AlertTriangle },
  danger: { box: "border-danger/30 bg-danger-soft text-danger-foreground", Icon: XCircle },
} as const;

export interface AlertProps {
  variant?: keyof typeof VARIANTS;
  title?: string;
  children?: ReactNode;
  className?: string;
}

export function Alert({ variant = "info", title, children, className }: AlertProps) {
  const { box, Icon } = VARIANTS[variant];
  const role = variant === "danger" || variant === "warning" ? "alert" : "status";
  return (
    <div role={role} className={cn("flex gap-3 rounded-lg border p-4 text-sm", box, className)}>
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1 space-y-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="leading-relaxed">{children}</div> : null}
      </div>
    </div>
  );
}
