"use client";

import type { ReactNode } from "react";
import type { FieldPath, FieldValues, UseFormReturn } from "react-hook-form";
import { FormCheckbox } from "./fields/form-checkbox";
import { FormComboBox } from "./fields/form-combo-box";
import { FormDatePicker } from "./fields/form-date-picker";
import { FormInput } from "./fields/form-input";
import { FormRadioGroup } from "./fields/form-radio-group";
import { FormSelect } from "./fields/form-select";
import { FormSwitch } from "./fields/form-switch";
import { FormTextarea } from "./fields/form-textarea";
import type { FieldOption } from "./fields/field-types";

type ColSpan = 1 | 2 | 3 | "full";

interface FieldConfigBase<TFieldValues extends FieldValues> {
  name: FieldPath<TFieldValues>;
  label?: string;
  description?: ReactNode;
  placeholder?: string;
  disabled?: boolean;
  /** Grid columns the field spans (applies from the `md` breakpoint up). */
  colSpan?: ColSpan;
  hidden?: boolean;
  /** Overrides the required mark derived from the schema. */
  required?: boolean;
}

export type FieldConfig<TFieldValues extends FieldValues = FieldValues, TTransformed = TFieldValues> =
  | (FieldConfigBase<TFieldValues> & {
      type: "text" | "email" | "password" | "number" | "tel";
      autoComplete?: string;
      inputMode?: "text" | "numeric" | "decimal" | "tel" | "email" | "url" | "search";
      dir?: "ltr" | "rtl" | "auto";
      min?: number | string;
      max?: number | string;
      step?: number | string;
      maxLength?: number;
      revealLabels?: { show: string; hide: string };
    })
  | (FieldConfigBase<TFieldValues> & { type: "textarea"; rows?: number; maxLength?: number })
  | (FieldConfigBase<TFieldValues> & { type: "select"; options: FieldOption[]; allowClear?: boolean })
  | (FieldConfigBase<TFieldValues> & {
      type: "combobox";
      options: FieldOption[];
      multiple?: boolean;
      searchPlaceholder?: string;
      emptyMessage?: string;
      onSearchChange?: (text: string) => void;
      loading?: boolean;
      allowClear?: boolean;
      selectedOptions?: FieldOption[];
    })
  | (FieldConfigBase<TFieldValues> & { type: "checkbox" })
  | (FieldConfigBase<TFieldValues> & { type: "switch" })
  | (FieldConfigBase<TFieldValues> & {
      type: "radio";
      options: FieldOption[];
      orientation?: "vertical" | "horizontal";
    })
  | (FieldConfigBase<TFieldValues> & { type: "date"; min?: string; max?: string })
  | (FieldConfigBase<TFieldValues> & {
      type: "custom";
      render: (args: { form: UseFormReturn<TFieldValues, unknown, TTransformed>; name: FieldPath<TFieldValues> }) => ReactNode;
    });

interface FormFieldRendererProps<TFieldValues extends FieldValues, TTransformed> {
  config: FieldConfig<TFieldValues, TTransformed>;
  form: UseFormReturn<TFieldValues, unknown, TTransformed>;
  /** Disables the field in addition to its own `disabled` (form disabled / submitting). */
  disabled: boolean;
  /** Required mark resolved by CustomForm (schema-derived unless the config overrides it). */
  required: boolean;
}

/** Renders one FieldConfig with the matching Form* component. */
export function FormFieldRenderer<TFieldValues extends FieldValues, TTransformed = TFieldValues>({
  config,
  form,
  disabled,
  required,
}: FormFieldRendererProps<TFieldValues, TTransformed>) {
  const common = {
    control: form.control,
    name: config.name,
    label: config.label,
    description: config.description,
    required,
    disabled: disabled || config.disabled,
  };

  switch (config.type) {
    case "text":
    case "email":
    case "password":
    case "number":
    case "tel":
      return (
        <FormInput
          {...common}
          type={config.type}
          placeholder={config.placeholder}
          autoComplete={config.autoComplete}
          inputMode={config.inputMode ?? (config.type === "number" ? "decimal" : undefined)}
          dir={config.dir ?? (config.type === "email" || config.type === "tel" ? "ltr" : undefined)}
          min={config.min}
          max={config.max}
          step={config.step}
          maxLength={config.maxLength}
          revealLabels={config.revealLabels}
        />
      );
    case "textarea":
      return (
        <FormTextarea
          {...common}
          placeholder={config.placeholder}
          rows={config.rows}
          maxLength={config.maxLength}
        />
      );
    case "select":
      return (
        <FormSelect
          {...common}
          options={config.options}
          placeholder={config.placeholder}
          allowClear={config.allowClear}
        />
      );
    case "combobox":
      return (
        <FormComboBox
          {...common}
          options={config.options}
          multiple={config.multiple}
          placeholder={config.placeholder}
          searchPlaceholder={config.searchPlaceholder}
          emptyMessage={config.emptyMessage}
          onSearchChange={config.onSearchChange}
          loading={config.loading}
          allowClear={config.allowClear}
          selectedOptions={config.selectedOptions}
        />
      );
    case "checkbox":
      return <FormCheckbox {...common} />;
    case "switch":
      return <FormSwitch {...common} />;
    case "radio":
      return <FormRadioGroup {...common} options={config.options} orientation={config.orientation} />;
    case "date":
      return <FormDatePicker {...common} min={config.min} max={config.max} />;
    case "custom":
      return <>{config.render({ form: form, name: config.name })}</>;
  }
}
