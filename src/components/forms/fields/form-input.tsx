"use client";

import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { Controller, type FieldPath, type FieldValues } from "react-hook-form";
import { cn } from "@/lib/utils";
import { CONTROL_CLASS } from "./field-styles";
import { toInputValue, type BaseFieldProps } from "./field-types";
import { FormFieldShell, getFieldAria } from "./form-field-shell";

export type FormInputType = "text" | "email" | "password" | "number" | "tel" | "search" | "url";

export interface FormInputProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
  TTransformed = TFieldValues,
> extends BaseFieldProps<TFieldValues, TName, TTransformed> {
  type?: FormInputType;
  placeholder?: string;
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
  startIcon?: ReactNode;
  endAdornment?: ReactNode;
  /** Accessible names for the password show/hide button (falls back to form.showPassword/hidePassword keys when they exist). */
  revealLabels?: { show: string; hide: string };
  /**
   * Force a direction, e.g. "ltr" for emails, ISBNs and member ids in Arabic UI. A plain text field without
   * icons defaults to "auto" (free text: English typed into the Arabic UI keeps its punctuation on the right
   * side); number, email, tel, password, url and search fields keep the page direction unless set.
   */
  dir?: "ltr" | "rtl" | "auto";
  min?: number | string;
  max?: number | string;
  step?: number | string;
  maxLength?: number;
}

export function FormInput<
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
  type = "text",
  placeholder,
  inputMode,
  autoComplete,
  startIcon,
  endAdornment,
  revealLabels,
  dir,
  min,
  max,
  step,
  maxLength,
}: FormInputProps<TFieldValues, TName, TTransformed>) {
  const id = useId();
  const t = useTranslations();
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";
  const effectiveType = isPassword && revealed ? "text" : type;
  // Icons/adornments are positioned from the page direction, so only a plain free-text field follows its content.
  const effectiveDir = dir ?? (type === "text" && !startIcon && !endAdornment ? "auto" : undefined);

  const revealLabel = revealLabels
    ? revealed
      ? revealLabels.hide
      : revealLabels.show
    : t.has(revealed ? "form.hidePassword" : "form.showPassword")
      ? t(revealed ? "form.hidePassword" : "form.showPassword")
      : undefined;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const error = fieldState.error?.message;
        const hasEnd = isPassword || endAdornment;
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
              {startIcon ? (
                <span className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-3 text-muted-foreground [&_svg]:size-4">
                  {startIcon}
                </span>
              ) : null}
              <input
                id={id}
                ref={field.ref}
                name={field.name}
                type={effectiveType}
                value={toInputValue(field.value)}
                onChange={(event) => field.onChange(event.target.value)}
                onBlur={field.onBlur}
                disabled={disabled}
                placeholder={placeholder}
                inputMode={inputMode}
                autoComplete={autoComplete}
                dir={effectiveDir}
                min={min}
                max={max}
                step={step}
                maxLength={maxLength}
                className={cn(CONTROL_CLASS, "text-start", startIcon && "ps-10", hasEnd && "pe-10")}
                {...getFieldAria(id, { hasDescription: Boolean(description), hasError: Boolean(error) })}
              />
              {hasEnd ? (
                <span className="absolute inset-y-0 end-0 flex items-center pe-2 text-muted-foreground [&_svg]:size-4">
                  {isPassword ? (
                    <button
                      type="button"
                      onClick={() => setRevealed((value) => !value)}
                      disabled={disabled}
                      aria-pressed={revealed}
                      aria-label={revealLabel}
                      className="inline-flex size-7 items-center justify-center rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-50"
                    >
                      {revealed ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                    </button>
                  ) : (
                    endAdornment
                  )}
                </span>
              ) : null}
            </div>
          </FormFieldShell>
        );
      }}
    />
  );
}
