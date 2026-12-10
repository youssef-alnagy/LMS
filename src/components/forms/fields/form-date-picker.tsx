"use client";

import { useId } from "react";
import { Controller, type FieldPath, type FieldValues } from "react-hook-form";
import { cn } from "@/lib/utils";
import { CONTROL_CLASS } from "./field-styles";
import { toInputValue, type BaseFieldProps } from "./field-types";
import { FormFieldShell, getFieldAria } from "./form-field-shell";

export interface FormDatePickerProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
  TTransformed = TFieldValues,
> extends BaseFieldProps<TFieldValues, TName, TTransformed> {
  /** Inclusive bounds as "YYYY-MM-DD". */
  min?: string;
  max?: string;
}

/** Native date input; the form value is always a "YYYY-MM-DD" string (or ""). */
export function FormDatePicker<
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
  min,
  max,
}: FormDatePickerProps<TFieldValues, TName, TTransformed>) {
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
            <input
              id={id}
              ref={field.ref}
              name={field.name}
              type="date"
              value={toInputValue(field.value)}
              onChange={(event) => field.onChange(event.target.value)}
              onBlur={field.onBlur}
              disabled={disabled}
              min={min}
              max={max}
              className={cn(CONTROL_CLASS, "text-start")}
              {...getFieldAria(id, { hasDescription: Boolean(description), hasError: Boolean(error) })}
            />
          </FormFieldShell>
        );
      }}
    />
  );
}
