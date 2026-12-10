"use client";

import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";
import { useTranslations } from "next-intl";
import { useCallback, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "./button";

export interface ConfirmOptions {
  title?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

interface ConfirmState {
  options: ConfirmOptions;
  resolve: (value: boolean) => void;
}

/* Tiny module-level store: one dialog at a time, rendered by <ConfirmDialogHost />. */
let current: ConfirmState | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ConfirmState | null {
  return current;
}

/** Opens the confirmation dialog and resolves true (confirmed) or false (cancelled/dismissed). */
export function confirm(options: ConfirmOptions = {}): Promise<boolean> {
  // A new request supersedes (cancels) an unresolved earlier one.
  current?.resolve(false);
  return new Promise<boolean>((resolve) => {
    current = { options, resolve };
    emit();
  });
}

function settle(value: boolean): void {
  const state = current;
  if (!state) return;
  current = null;
  emit();
  state.resolve(value);
}

/** Hook form of `confirm`. The returned function is referentially stable. */
export function useConfirm(): (options?: ConfirmOptions) => Promise<boolean> {
  return useCallback((options?: ConfirmOptions) => confirm(options), []);
}

/** Mount once in the app providers. */
export function ConfirmDialogHost() {
  const t = useTranslations("dialog");
  const state = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const options = state?.options;

  return (
    <AlertDialogPrimitive.Root open={state !== null} onOpenChange={(open) => (open ? undefined : settle(false))}>
      <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
        <AlertDialogPrimitive.Content className="fixed inset-x-0 top-1/2 z-50 mx-auto grid w-[calc(100%-2rem)] max-w-md -translate-y-1/2 gap-4 rounded-xl border border-border bg-surface p-6 shadow-dialog">
          <div className="flex flex-col gap-1.5 text-start">
            <AlertDialogPrimitive.Title className="text-lg font-semibold leading-tight">
              {options?.title ?? t("confirmTitle")}
            </AlertDialogPrimitive.Title>
            <AlertDialogPrimitive.Description className="text-sm text-muted-foreground">
              {options?.description ?? t("confirmDescription")}
            </AlertDialogPrimitive.Description>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialogPrimitive.Cancel className={buttonVariants({ variant: "outline" })}>
              {options?.cancelLabel ?? t("cancel")}
            </AlertDialogPrimitive.Cancel>
            <AlertDialogPrimitive.Action
              className={cn(buttonVariants({ variant: options?.destructive ? "danger" : "primary" }))}
              onClick={() => settle(true)}
            >
              {options?.confirmLabel ?? t("confirm")}
            </AlertDialogPrimitive.Action>
          </div>
        </AlertDialogPrimitive.Content>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}
