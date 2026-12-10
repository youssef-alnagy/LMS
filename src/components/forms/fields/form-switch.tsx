"use client";

import { useId } from "react";
import { Controller, type FieldPath, type FieldValues } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { BaseFieldProps } from "./field-types";
import { FormFieldShell, getFieldAria } from "./form-field-shell";

export type FormSwitchProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
  TTransformed = TFieldValues,
> = BaseFieldProps<TFieldValues, TName, TTransformed>;

/** Boolean toggle (role="switch"). */
export function FormSwitch<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
  TTransformed = TFieldValues,
>({
  control,
  name,
  label,
  description,
  required,
  disabled,
  className,
}: FormSwitchProps<TFieldValues, TName, TTransformed>) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const error = fieldState.error?.message;
        const checked = Boolean(field.value);
        return (
          <FormFieldShell id={id} description={description} error={error} className={className}>
            <div className="flex items-center gap-3">
              <button
                id={id}
                ref={field.ref}
                type="button"
                role="switch"
                aria-checked={checked}
                disabled={disabled}
                onClick={() => field.onChange(!checked)}
                onBlur={field.onBlur}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50",
                  checked ? "bg-primary" : "bg-surface-sunken",
                )}
                {...getFieldAria(id, { hasDescription: Boolean(description), hasError: Boolean(error) })}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none block size-5 rounded-full bg-surface shadow-sm transition-transform",
                    checked ? "translate-x-5 rtl:-translate-x-5" : "translate-x-0.5 rtl:-translate-x-0.5",
                  )}
                />
              </button>
              {label ? (
                <Label htmlFor={id} required={required} className="cursor-pointer font-normal">
                  {label}
                </Label>
              ) : null}
            </div>
          </FormFieldShell>
        );
      }}
    />
  );
}
