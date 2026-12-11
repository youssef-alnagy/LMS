"use client";

import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

/** Radix cannot hold "" as an item value; "" in our API means "no selection / all". */
const EMPTY = "__lms_empty__";

export const SELECT_TRIGGER_CLASS =
  "flex w-full items-center justify-between gap-2 rounded-md border border-input bg-surface px-3 text-start text-sm text-foreground " +
  "transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 " +
  "disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted-foreground data-[placeholder]:text-subtle-foreground " +
  "aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/30";

const SIZE = { sm: "h-9", md: "h-10" } as const;

export interface SelectProps
  extends Omit<ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>, "value" | "defaultValue" | "onChange"> {
  value: string;
  onValueChange: (value: string) => void;
  options: readonly SelectOption[];
  placeholder?: string;
  /** Adds a first option with value "" (e.g. "All") so the selection can be reset. */
  emptyOption?: string;
  size?: keyof typeof SIZE;
  name?: string;
  contentClassName?: string;
}

/**
 * The LMS select: Radix Select styled with the design tokens. Keyboard accessible, RTL-aware
 * (inherits the document direction through the app's DirectionProvider), portalled so it is never
 * clipped by dialogs, cards or scroll containers. Use it everywhere instead of a native <select>.
 */
export const Select = forwardRef<HTMLButtonElement, SelectProps>(function Select(
  {
    value,
    onValueChange,
    options,
    placeholder,
    emptyOption,
    size = "md",
    name,
    disabled,
    className,
    contentClassName,
    ...triggerProps
  },
  ref,
) {
  const t = useTranslations("select");
  const items: SelectOption[] = emptyOption ? [{ value: "", label: emptyOption }, ...options] : [...options];
  const radixValue = value === "" ? (emptyOption ? EMPTY : "") : value;

  return (
    <SelectPrimitive.Root
      value={radixValue}
      onValueChange={(next) => onValueChange(next === EMPTY ? "" : next)}
      disabled={disabled}
      name={name}
    >
      <SelectPrimitive.Trigger ref={ref} className={cn(SELECT_TRIGGER_CLASS, SIZE[size], className)} {...triggerProps}>
        <span className="min-w-0 flex-1 truncate">
          <SelectPrimitive.Value placeholder={placeholder ?? t("placeholder")} />
        </span>
        <SelectPrimitive.Icon asChild>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          collisionPadding={8}
          className={cn(
            "z-50 max-h-[min(20rem,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-md border border-border bg-surface text-foreground shadow-popover",
            contentClassName,
          )}
        >
          <SelectPrimitive.Viewport className="p-1">
            {items.map((option) => (
              <SelectPrimitive.Item
                key={option.value || EMPTY}
                value={option.value === "" ? EMPTY : option.value}
                disabled={option.disabled}
                className="relative flex cursor-pointer select-none items-center rounded-sm py-2 pe-3 ps-8 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-primary-soft data-[highlighted]:text-primary-soft-foreground data-[state=checked]:font-medium"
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
  );
});
