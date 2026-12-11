"use client";

import { Command } from "cmdk";
import { Check, ChevronDown, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { forwardRef, useId, useRef, useState, type ReactNode } from "react";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { SELECT_TRIGGER_CLASS } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

export interface ComboboxOption {
  value: string;
  label: string;
  /** Secondary line under the label (e.g. author, email). */
  description?: ReactNode;
  /** Trailing content (e.g. an availability badge). */
  meta?: ReactNode;
  disabled?: boolean;
}

export interface ComboboxProps {
  value: string | string[];
  onValueChange: (value: string | string[]) => void;
  options: readonly ComboboxOption[];
  /** Multiple: the value is string[] and the selection renders as removable chips. */
  multiple?: boolean;
  /** Labels for selected values not present in `options` (async results that changed). */
  selectedOptions?: readonly ComboboxOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  /** Async mode: called with the typed text; client-side filtering is then disabled. */
  onSearchChange?: (text: string) => void;
  loading?: boolean;
  /** Shown instead of the options when loading them failed. */
  errorMessage?: string;
  /** Single mode: show a clear button. Default true. */
  allowClear?: boolean;
  disabled?: boolean;
  size?: "sm" | "md";
  id?: string;
  className?: string;
  onBlur?: () => void;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-required"?: boolean;
}

function toValues(value: string | string[], multiple: boolean): string[] {
  if (multiple) return Array.isArray(value) ? value : [];
  return typeof value === "string" && value !== "" ? [value] : [];
}

/**
 * Searchable select (cmdk list in a portalled Radix popover, so it is never clipped by dialogs).
 * Static options are filtered client-side; pass `onSearchChange` for server-side search
 * (see `useEndpointOptions`). Adapted from the toolkit's ComboBoxBase.
 */
export const Combobox = forwardRef<HTMLButtonElement, ComboboxProps>(function Combobox(
  {
    value,
    onValueChange,
    options,
    multiple = false,
    selectedOptions = [],
    placeholder,
    searchPlaceholder,
    emptyMessage,
    onSearchChange,
    loading = false,
    errorMessage,
    allowClear = true,
    disabled,
    size = "md",
    id: idProp,
    className,
    onBlur,
    ...aria
  },
  ref,
) {
  const t = useTranslations("combobox");
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const listId = `${id}-listbox`;
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const picked = useRef<Record<string, ComboboxOption>>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const values = toValues(value, multiple);

  function optionOf(optionValue: string): ComboboxOption | undefined {
    return (
      options.find((o) => o.value === optionValue) ??
      picked.current[optionValue] ??
      selectedOptions.find((o) => o.value === optionValue)
    );
  }
  const labelOf = (optionValue: string) => optionOf(optionValue)?.label ?? optionValue;

  function setOpenState(next: boolean) {
    setOpen(next);
    if (!next) {
      setSearch("");
      onSearchChange?.("");
      onBlur?.();
    }
  }

  function select(option: ComboboxOption) {
    picked.current[option.value] = option;
    if (multiple) {
      onValueChange(values.includes(option.value) ? values.filter((v) => v !== option.value) : [...values, option.value]);
      return;
    }
    onValueChange(option.value);
    setOpenState(false);
  }

  let triggerText: string = placeholder ?? t("placeholder");
  if (values.length > 0) {
    triggerText = multiple ? t("selectedCount", { count: values.length }) : labelOf(values[0] ?? "");
  }
  const showClear = allowClear && !multiple && values.length > 0 && !disabled;

  return (
    <div className={cn("relative", className)}>
      <Popover open={open} onOpenChange={setOpenState}>
        <PopoverAnchor asChild>
          <button
            id={id}
            ref={ref}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-haspopup="listbox"
            aria-controls={open ? listId : undefined}
            disabled={disabled}
            onClick={() => setOpenState(!open)}
            data-placeholder={values.length === 0 ? "" : undefined}
            className={cn(SELECT_TRIGGER_CLASS, size === "sm" ? "h-9" : "h-10", showClear && "pe-14")}
            {...aria}
          >
            <span className="min-w-0 flex-1 truncate">{triggerText}</span>
            <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverAnchor>
        <PopoverContent
          className="w-[var(--radix-popover-trigger-width)] min-w-64 p-0"
          // Focus the search input as the popover's own initial focus. (A plain `autoFocus` runs before the
          // popover's focus scope exists, so inside a modal dialog the dialog's trap would take it back.)
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            inputRef.current?.focus();
          }}
        >
          <Command shouldFilter={!onSearchChange} loop label={searchPlaceholder ?? t("searchPlaceholder")}>
            <Command.Input
              ref={inputRef}
              value={search}
              onValueChange={(text) => {
                setSearch(text);
                onSearchChange?.(text);
              }}
              placeholder={searchPlaceholder ?? t("searchPlaceholder")}
              className="h-10 w-full border-b border-border bg-transparent px-3 text-start text-sm outline-none placeholder:text-subtle-foreground"
            />
            <Command.List id={listId} className="max-h-72 overflow-y-auto p-1">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground" role="status">
                  <Spinner size="sm" />
                  <span>{t("loading")}</span>
                </div>
              ) : errorMessage ? (
                <div role="alert" className="py-4 text-center text-sm text-danger">
                  {errorMessage}
                </div>
              ) : (
                <Command.Empty className="py-4 text-center text-sm text-muted-foreground">
                  {emptyMessage ?? t("empty")}
                </Command.Empty>
              )}
              {loading || errorMessage
                ? null
                : options.map((option) => {
                    const isSelected = values.includes(option.value);
                    return (
                      <Command.Item
                        key={option.value}
                        value={`${option.label} ${option.value}`}
                        disabled={option.disabled}
                        onSelect={() => select(option)}
                        className="relative flex cursor-pointer select-none items-center gap-3 rounded-sm py-2 pe-3 ps-8 text-sm outline-none data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-50 data-[selected=true]:bg-primary-soft data-[selected=true]:text-primary-soft-foreground"
                      >
                        <span className="absolute start-2 top-2.5 flex size-4 items-center justify-center">
                          {isSelected ? <Check aria-hidden="true" className="size-4" /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{option.label}</span>
                          {option.description ? (
                            <span className="mt-0.5 block truncate text-xs text-muted-foreground">{option.description}</span>
                          ) : null}
                        </span>
                        {option.meta ? <span className="shrink-0">{option.meta}</span> : null}
                      </Command.Item>
                    );
                  })}
            </Command.List>
          </Command>
        </PopoverContent>
      </Popover>
      {showClear ? (
        <button
          type="button"
          onClick={() => {
            onValueChange("");
            onBlur?.();
          }}
          aria-label={t("clear")}
          className="absolute end-8 top-2 inline-flex size-6 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <X aria-hidden="true" className="size-3.5" />
        </button>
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
                    onValueChange(values.filter((v) => v !== optionValue));
                    onBlur?.();
                  }}
                  aria-label={t("remove", { label: optionLabel })}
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
});
