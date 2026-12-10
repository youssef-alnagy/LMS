"use client";

import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

export type ToastVariant = "success" | "error" | "info" | "warning";

export interface ToastItem {
  id: number;
  variant: ToastVariant;
  title: string;
  description?: string;
}

const AUTO_DISMISS_MS = 5000;

/* Module-level store so `toast.*` works from anywhere (event handlers, mutations). */
let toasts: readonly ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const EMPTY: readonly ToastItem[] = [];

function emit(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function add(variant: ToastVariant, title: string, description?: string): number {
  const id = nextId++;
  toasts = [...toasts, { id, variant, title, description }];
  emit();
  return id;
}

function dismiss(id: number): void {
  const next = toasts.filter((item) => item.id !== id);
  if (next.length === toasts.length) return;
  toasts = next;
  emit();
}

export const toast = {
  success: (title: string, description?: string) => add("success", title, description),
  error: (title: string, description?: string) => add("error", title, description),
  info: (title: string, description?: string) => add("info", title, description),
  warning: (title: string, description?: string) => add("warning", title, description),
  dismiss,
};

const STYLES: Record<ToastVariant, { box: string; Icon: typeof Info }> = {
  success: { box: "text-success-foreground [&_svg]:text-success", Icon: CheckCircle2 },
  error: { box: "text-danger-foreground [&_svg]:text-danger", Icon: XCircle },
  info: { box: "text-info-foreground [&_svg]:text-info", Icon: Info },
  warning: { box: "text-warning-foreground [&_svg]:text-warning", Icon: AlertTriangle },
};

function ToastView({ item, dismissLabel }: { item: ToastItem; dismissLabel: string }) {
  const { id } = item;
  useEffect(() => {
    const timer = setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [id]);

  const { box, Icon } = STYLES[item.variant];
  return (
    <div
      role={item.variant === "error" ? "alert" : "status"}
      className="pointer-events-auto flex items-start gap-3 rounded-lg border border-border bg-surface p-4 shadow-popover"
    >
      <span className={cn("mt-0.5 shrink-0", box)}>
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-sm font-semibold text-foreground">{item.title}</p>
        {item.description ? <p className="text-sm text-muted-foreground">{item.description}</p> : null}
      </div>
      <button
        type="button"
        aria-label={dismissLabel}
        onClick={() => dismiss(id)}
        className="shrink-0 rounded-sm p-1 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

/** Mount once in the app providers. */
export function Toaster() {
  const t = useTranslations("toast");
  const items = useSyncExternalStore(
    subscribe,
    () => toasts,
    () => EMPTY,
  );

  return (
    <div
      role="region"
      aria-live="polite"
      aria-label={t("region")}
      className="pointer-events-none fixed bottom-4 end-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
    >
      {items.map((item) => (
        <ToastView key={item.id} item={item} dismissLabel={t("dismiss")} />
      ))}
    </div>
  );
}
