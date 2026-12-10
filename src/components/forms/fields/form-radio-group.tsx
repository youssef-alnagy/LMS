"use client";

import { useId } from "react";
import { Controller, type FieldPath, type FieldValues } from "react-hook-form";
import { cn } from "@/lib/utils";
import { TOGGLE_BOX_CLASS } from "./field-styles";
import type { BaseFieldProps, FieldOption } from "./field-types";
import { FormFieldShell, getFieldAria } from "./form-field-shell";

export interface FormRadioGroupProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
  TTransformed = TFieldValues,
> extends BaseFieldProps<TFieldValues, TName, TTransformed> {
  options: FieldOption[];
  orientation?: "vertical" | "horizontal";
}

export function FormRadioGroup<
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
  orientation = "vertical",
}: FormRadioGroupProps<TFieldValues, TName, TTransformed>) {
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
            groupLabel
          >
            <div
              role="radiogroup"
              aria-labelledby={label ? `${id}-label` : undefined}
              className={cn("flex gap-x-6 gap-y-2", orientation === "vertical" ? "flex-col" : "flex-row flex-wrap")}
              {...getFieldAria(id, { hasDescription: Boolean(description), hasError: Boolean(error) })}
            >
              {options.map((option, index) => {
                const optionId = `${id}-${index}`;
                return (
                  <div key={option.value} className="flex items-center gap-2">
                    <span className="relative inline-flex">
                      <input
                        id={optionId}
                        ref={index === 0 ? field.ref : undefined}
                        type="radio"
                        name={field.name}
                        value={option.value}
                        checked={field.value === option.value}
                        onChange={() => field.onChange(option.value)}
                        onBlur={field.onBlur}
                        disabled={disabled || option.disabled}
                        className={cn(TOGGLE_BOX_CLASS, "rounded-full")}
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 m-auto size-1.5 rounded-full bg-primary-foreground opacity-0 peer-checked:opacity-100"
                      />
                    </span>
                    <label
                      htmlFor={optionId}
                      className="cursor-pointer text-sm text-foreground"
                    >
                      {option.label}
                    </label>
                  </div>
                );
              })}
            </div>
          </FormFieldShell>
        );
      }}
    />
  );
}
