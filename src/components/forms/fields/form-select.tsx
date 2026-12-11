"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { Controller, type FieldPath, type FieldValues } from "react-hook-form";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toInputValue, type BaseFieldProps, type FieldOption } from "./field-types";
import { FormFieldShell, getFieldAria } from "./form-field-shell";

export interface FormSelectProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
  TTransformed = TFieldValues,
> extends BaseFieldProps<TFieldValues, TName, TTransformed> {
  options: FieldOption[];
  placeholder?: string;
  /** Shows a button that resets the value to "". */
  allowClear?: boolean;
}

/** Form-bound LMS `Select`; values are strings ("" means no selection). */
export function FormSelect<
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
  options,
  placeholder,
  allowClear = false,
}: FormSelectProps<TFieldValues, TName, TTransformed>) {
  const id = useId();
  const t = useTranslations();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const error = fieldState.error?.message;
        const value = toInputValue(field.value);
        const showClear = allowClear && value !== "" && !disabled;
        return (
          <FormFieldShell
            id={id}
            label={label}
            description={description}
            required={required}
            error={error}
            className={className}
          >
            <div className="relative">
              <Select
                id={id}
                ref={field.ref}
                name={field.name}
                value={value}
                onValueChange={(next) => field.onChange(next)}
                onBlur={field.onBlur}
                options={options}
                placeholder={placeholder}
                disabled={disabled}
                className={cn(showClear && "pe-14")}
                {...getFieldAria(id, { hasDescription: Boolean(description), hasError: Boolean(error) })}
              />
              {showClear ? (
                <button
                  type="button"
                  onClick={() => field.onChange("")}
                  aria-label={t("combobox.clear")}
                  className="absolute inset-y-0 end-8 my-auto inline-flex size-6 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              ) : null}
            </div>
          </FormFieldShell>
        );
      }}
    />
  );
}
