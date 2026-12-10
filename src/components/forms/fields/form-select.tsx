"use client";

import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { Controller, type FieldPath, type FieldValues } from "react-hook-form";
import { cn } from "@/lib/utils";
import { CONTROL_CLASS } from "./field-styles";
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

/** Radix Select; values are strings ("" means no selection). */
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
              <SelectPrimitive.Root
                value={value}
                onValueChange={(next) => field.onChange(next)}
                disabled={disabled}
                name={field.name}
              >
                <SelectPrimitive.Trigger
                  id={id}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  className={cn(
                    CONTROL_CLASS,
                    "flex items-center justify-between gap-2 text-start data-[placeholder]:text-subtle-foreground",
                    showClear && "pe-14",
                  )}
                  {...getFieldAria(id, { hasDescription: Boolean(description), hasError: Boolean(error) })}
                >
                  <span className="min-w-0 flex-1 truncate">
                    <SelectPrimitive.Value placeholder={placeholder ?? t("select.placeholder")} />
                  </span>
                  <SelectPrimitive.Icon asChild>
                    <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  </SelectPrimitive.Icon>
                </SelectPrimitive.Trigger>
                <SelectPrimitive.Portal>
                  <SelectPrimitive.Content
                    position="popper"
                    sideOffset={4}
                    className="z-50 max-h-[min(20rem,var(--radix-select-content-available-height))] w-[var(--radix-select-trigger-width)] overflow-hidden rounded-md border border-border bg-surface text-foreground shadow-popover"
                  >
                    <SelectPrimitive.Viewport className="p-1">
                      {options.map((option) => (
                        <SelectPrimitive.Item
                          key={option.value}
                          value={option.value}
                          disabled={option.disabled}
                          className="relative flex cursor-pointer select-none items-center rounded-sm py-2 pe-3 ps-8 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-primary-soft data-[highlighted]:text-primary-soft-foreground"
                        >
                          <span className="absolute start-2 flex size-4 items-center justify-center">
                            <SelectPrimitive.ItemIndicator>
                              <Check aria-hidden="true" className="size-4" />
                            </SelectPrimitive.ItemIndicator>
                          </span>
                          <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                        </SelectPrimitive.Item>
                      ))}
                    </SelectPrimitive.Viewport>
                  </SelectPrimitive.Content>
                </SelectPrimitive.Portal>
              </SelectPrimitive.Root>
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
