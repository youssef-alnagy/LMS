"use client";

import { useId } from "react";
import { Controller, type FieldPath, type FieldValues } from "react-hook-form";
import { cn } from "@/lib/utils";
import { CONTROL_CLASS } from "./field-styles";
import { toInputValue, type BaseFieldProps } from "./field-types";
import { FormFieldShell, getFieldAria } from "./form-field-shell";

export interface FormTextareaProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
  TTransformed = TFieldValues,
> extends BaseFieldProps<TFieldValues, TName, TTransformed> {
  placeholder?: string;
  rows?: number;
  maxLength?: number;
}

export function FormTextarea<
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
  placeholder,
  rows = 4,
  maxLength,
}: FormTextareaProps<TFieldValues, TName, TTransformed>) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const error = fieldState.error?.message;
        return (
          <FormFieldShell
            id={id}
            label={label}
            description={description}
            required={required}
            error={error}
            className={className}
          >
            <textarea
              id={id}
              ref={field.ref}
              name={field.name}
              value={toInputValue(field.value)}
              onChange={(event) => field.onChange(event.target.value)}
              onBlur={field.onBlur}
              disabled={disabled}
              placeholder={placeholder}
              rows={rows}
              dir="auto"
              maxLength={maxLength}
              className={cn(CONTROL_CLASS, "h-auto min-h-20 resize-y py-2 text-start")}
              {...getFieldAria(id, { hasDescription: Boolean(description), hasError: Boolean(error) })}
            />
          </FormFieldShell>
        );
      }}
    />
  );
}
