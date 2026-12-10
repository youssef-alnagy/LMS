"use client";

import { Check } from "lucide-react";
import { useId } from "react";
import { Controller, type FieldPath, type FieldValues } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { TOGGLE_BOX_CLASS } from "./field-styles";
import type { BaseFieldProps } from "./field-types";
import { FormFieldShell, getFieldAria } from "./form-field-shell";

export type FormCheckboxProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
  TTransformed = TFieldValues,
> = BaseFieldProps<TFieldValues, TName, TTransformed>;

/** Boolean checkbox; the label sits beside the box. */
export function FormCheckbox<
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
}: FormCheckboxProps<TFieldValues, TName, TTransformed>) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const error = fieldState.error?.message;
        return (
          <FormFieldShell id={id} description={description} error={error} className={className}>
            <div className="flex items-center gap-2">
              <span className="relative inline-flex">
                <input
                  id={id}
                  ref={field.ref}
                  name={field.name}
                  type="checkbox"
                  checked={Boolean(field.value)}
                  onChange={(event) => field.onChange(event.target.checked)}
                  onBlur={field.onBlur}
                  disabled={disabled}
                  className={cn(TOGGLE_BOX_CLASS, "rounded-sm")}
                  {...getFieldAria(id, { hasDescription: Boolean(description), hasError: Boolean(error) })}
                />
                <Check
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 m-auto size-3 text-primary-foreground opacity-0 peer-checked:opacity-100"
                />
              </span>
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
