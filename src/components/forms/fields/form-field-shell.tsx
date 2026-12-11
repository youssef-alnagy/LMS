"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { translateMessage } from "@/lib/validation/messages";

export interface FormFieldShellProps {
  /** Id of the control; label `htmlFor`, description and error ids derive from it. */
  id: string;
  label?: string;
  description?: ReactNode;
  required?: boolean;
  /** Raw error message (a validation key such as "validation.required" or plain text). */
  error?: string;
  className?: string;
  /** The control is a group (radio group): the label names it but must not focus/activate a single control. */
  groupLabel?: boolean;
  children: ReactNode;
}

export function getDescriptionId(id: string): string {
  return `${id}-description`;
}

export function getErrorId(id: string): string {
  return `${id}-error`;
}

/** aria attributes to spread on the control so it points at its description and error text. */
export function getFieldAria(id: string, state: { hasDescription: boolean; hasError: boolean }) {
  const ids = [
    state.hasDescription ? getDescriptionId(id) : undefined,
    state.hasError ? getErrorId(id) : undefined,
  ].filter(Boolean);
  return {
    "aria-invalid": state.hasError ? true : undefined,
    "aria-describedby": ids.length > 0 ? ids.join(" ") : undefined,
  } as const;
}

/** Label + control slot + description + translated error, shared by all fields. */
export function FormFieldShell({
  id,
  label,
  description,
  required,
  error,
  className,
  groupLabel,
  children,
}: FormFieldShellProps) {
  const t = useTranslations();
  const message = translateMessage(t, error);

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      {label ? (
        <div id={`${id}-label`}>
          <Label htmlFor={groupLabel ? undefined : id} required={required}>
            {label}
          </Label>
        </div>
      ) : null}
      {children}
      {description ? (
        <p id={getDescriptionId(id)} className="text-xs text-muted-foreground">
          {description}
        </p>
      ) : null}
      {message ? (
        <p id={getErrorId(id)} className="text-xs font-medium text-danger">
          {message}
        </p>
      ) : null}
    </div>
  );
}
