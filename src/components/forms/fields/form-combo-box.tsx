"use client";

import { useId } from "react";
import { Controller, type FieldPath, type FieldValues } from "react-hook-form";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { type BaseFieldProps } from "./field-types";
import { FormFieldShell, getFieldAria } from "./form-field-shell";

export interface FormComboBoxProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
  TTransformed = TFieldValues,
> extends BaseFieldProps<TFieldValues, TName, TTransformed> {
  options: readonly ComboboxOption[];
  /** Multiple: the form value is string[] and the selection renders as removable chips. */
  multiple?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  /** Async mode: called with the typed text; client-side filtering is then disabled. */
  onSearchChange?: (text: string) => void;
  loading?: boolean;
  errorMessage?: string;
  /** Single mode: show a clear button. Default true. */
  allowClear?: boolean;
  /** Labels for already-selected values that are not in `options` (async loading). */
  selectedOptions?: readonly ComboboxOption[];
}

/** Form-bound LMS `Combobox`. */
export function FormComboBox<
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
  multiple = false,
  ...comboboxProps
}: FormComboBoxProps<TFieldValues, TName, TTransformed>) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const error = fieldState.error?.message;
        const value: string | string[] = multiple
          ? Array.isArray(field.value)
            ? (field.value as unknown[]).map(String)
            : []
          : typeof field.value === "string"
            ? field.value
            : field.value === undefined || field.value === null
              ? ""
              : String(field.value);
        return (
          <FormFieldShell
            id={id}
            label={label}
            description={description}
            required={required}
            error={error}
            className={className}
          >
            <Combobox
              {...comboboxProps}
              id={id}
              ref={field.ref}
              multiple={multiple}
              value={value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              disabled={disabled}
              {...getFieldAria(id, { hasDescription: Boolean(description), hasError: Boolean(error) })}
            />
          </FormFieldShell>
        );
      }}
    />
  );
}
