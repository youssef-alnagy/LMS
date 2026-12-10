"use client";

import { Command } from "cmdk";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Controller, type FieldPath, type FieldValues } from "react-hook-form";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { CONTROL_CLASS } from "./field-styles";
import { type BaseFieldProps, type FieldOption } from "./field-types";
import { FormFieldShell, getFieldAria } from "./form-field-shell";

interface ComboBoxControlProps {
  id: string;
  options: FieldOption[];
  /** Labels for values that are not (or no longer) in `options`, e.g. the initial value of an async combobox. */
  selectedOptions: FieldOption[];
  multiple: boolean;
  value: unknown;
  onChange: (value: string | string[]) => void;
  onBlur: () => void;
  triggerRef: (element: HTMLButtonElement | null) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  onSearchChange?: (text: string) => void;
  loading: boolean;
  allowClear: boolean;
  disabled?: boolean;
  aria: ReturnType<typeof getFieldAria>;
}

function toValues(value: unknown, multiple: boolean): string[] {
  if (multiple) return Array.isArray(value) ? value.map(String) : [];
  return typeof value === "string" && value !== "" ? [value] : [];
}

function ComboBoxControl({
  id,
  options,
  selectedOptions,
  multiple,
  value,
  onChange,
  onBlur,
  triggerRef,
  placeholder,
  searchPlaceholder,
  emptyMessage,
  onSearchChange,
  loading,
  allowClear,
  disabled,
  aria,
}: ComboBoxControlProps) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Record<string, string>>({});
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = `${id}-listbox`;
  const values = toValues(value, multiple);

  function labelOf(optionValue: string): string {
    return (
      options.find((o) => o.value === optionValue)?.label ??
      picked[optionValue] ??
      selectedOptions.find((o) => o.value === optionValue)?.label ??
      optionValue
    );
  }

  function close(returnFocus: boolean) {
    setOpen(false);
    setSearch("");
    onSearchChange?.("");
    onBlur();
    if (returnFocus) buttonRef.current?.focus();
  }

  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    if (!open) return undefined;
    inputRef.current?.focus();
    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && containerRef.current?.contains(event.target)) return;
      closeRef.current(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        closeRef.current(true);
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function select(option: FieldOption) {
    setPicked((current) => ({ ...current, [option.value]: option.label }));
    if (multiple) {
      onChange(values.includes(option.value) ? values.filter((v) => v !== option.value) : [...values, option.value]);
      return;
    }
    onChange(option.value);
    close(true);
  }

  const placeholderText = placeholder ?? t("combobox.placeholder");
  let triggerText = placeholderText;
  if (values.length > 0) {
    triggerText = multiple ? t("combobox.selectedCount", { count: values.length }) : labelOf(values[0] ?? "");
  }
  const showClear = allowClear && !multiple && values.length > 0 && !disabled;

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        ref={(element) => {
          buttonRef.current = element;
          triggerRef(element);
        }}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => (open ? close(false) : setOpen(true))}
        className={cn(
          CONTROL_CLASS,
          "flex items-center justify-between gap-2 text-start",
          values.length === 0 && "text-subtle-foreground",
          showClear && "pe-14",
        )}
        {...aria}
      >
        <span className="min-w-0 flex-1 truncate">{triggerText}</span>
        <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </button>
      {showClear ? (
        <button
          type="button"
          onClick={() => {
            onChange("");
            onBlur();
          }}
          aria-label={t("combobox.clear")}
          className="absolute inset-y-0 end-8 my-auto inline-flex size-6 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <X aria-hidden="true" className="size-3.5" />
        </button>
      ) : null}
      {open ? (
        <div className="absolute start-0 top-full z-50 mt-1 w-full overflow-hidden rounded-md border border-border bg-surface text-foreground shadow-popover">
          <Command shouldFilter={!onSearchChange} loop label={searchPlaceholder ?? t("combobox.searchPlaceholder")}>
            <Command.Input
              ref={inputRef}
              value={search}
              onValueChange={(text) => {
                setSearch(text);
                onSearchChange?.(text);
              }}
              placeholder={searchPlaceholder ?? t("combobox.searchPlaceholder")}
              className="h-10 w-full border-b border-border bg-transparent px-3 text-start text-sm outline-none placeholder:text-subtle-foreground"
            />
            <Command.List id={listId} className="max-h-60 overflow-y-auto p-1">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
                  <Spinner size="sm" />
                </div>
              ) : (
                <Command.Empty className="py-4 text-center text-sm text-muted-foreground">
                  {emptyMessage ?? t("combobox.empty")}
                </Command.Empty>
              )}
              {options.map((option) => {
                const isSelected = values.includes(option.value);
                return (
                  <Command.Item
                    key={option.value}
                    value={option.label}
                    disabled={option.disabled}
                    onSelect={() => select(option)}
                    className="relative flex cursor-pointer select-none items-center rounded-sm py-2 pe-3 ps-8 text-sm outline-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 data-[selected=true]:bg-primary-soft data-[selected=true]:text-primary-soft-foreground"
                  >
                    <span className="absolute start-2 flex size-4 items-center justify-center">
                      {isSelected ? <Check aria-hidden="true" className="size-4" /> : null}
                    </span>
                    {option.label}
                  </Command.Item>
                );
              })}
            </Command.List>
          </Command>
        </div>
      ) : null}
      {multiple && values.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {values.map((optionValue) => {
            const optionLabel = labelOf(optionValue);
            return (
              <li
                key={optionValue}
                className="inline-flex items-center gap-1 rounded-full bg-primary-soft py-0.5 ps-2.5 pe-1 text-xs text-primary-soft-foreground"
              >
                <span>{optionLabel}</span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onChange(values.filter((v) => v !== optionValue));
                    onBlur();
                  }}
                  aria-label={t("combobox.remove", { label: optionLabel })}
                  className="inline-flex size-5 items-center justify-center rounded-full hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-50"
                >
                  <X aria-hidden="true" className="size-3" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export interface FormComboBoxProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
  TTransformed = TFieldValues,
> extends BaseFieldProps<TFieldValues, TName, TTransformed> {
  options: FieldOption[];
  /** Multiple: the form value is string[] and the selection renders as removable chips. */
  multiple?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  /** Async mode: called with the typed text; client-side filtering is then disabled. */
  onSearchChange?: (text: string) => void;
  loading?: boolean;
  /** Single mode: show a clear button. Default true. */
  allowClear?: boolean;
  /** Labels for already-selected values that are not in `options` (async loading). */
  selectedOptions?: FieldOption[];
}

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
  options,
  multiple = false,
  placeholder,
  searchPlaceholder,
  emptyMessage,
  onSearchChange,
  loading = false,
  allowClear = true,
  selectedOptions = [],
}: FormComboBoxProps<TFieldValues, TName, TTransformed>) {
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
            <ComboBoxControl
              id={id}
              options={options}
              selectedOptions={selectedOptions}
              multiple={multiple}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              triggerRef={field.ref}
              placeholder={placeholder}
              searchPlaceholder={searchPlaceholder}
              emptyMessage={emptyMessage}
              onSearchChange={onSearchChange}
              loading={loading}
              allowClear={allowClear}
              disabled={disabled}
              aria={getFieldAria(id, { hasDescription: Boolean(description), hasError: Boolean(error) })}
            />
          </FormFieldShell>
        );
      }}
    />
  );
}
