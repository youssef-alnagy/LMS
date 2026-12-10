import type { Control, FieldPath, FieldValues } from "react-hook-form";

export type FormControl<TFieldValues extends FieldValues, TTransformed = TFieldValues> = Control<
  TFieldValues,
  unknown,
  TTransformed
>;

/** Props shared by every `Form*` field component. Label/description/placeholder are already translated by the caller. */
export interface BaseFieldProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
  TTransformed = TFieldValues,
> {
  control: FormControl<TFieldValues, TTransformed>;
  name: TName;
  label?: string;
  description?: string;
  /** Shows the required mark. CustomForm derives it from the Zod schema. */
  required?: boolean;
  disabled?: boolean;
  /** Class for the field wrapper. */
  className?: string;
}

export interface FieldOption {
  label: string;
  value: string;
  disabled?: boolean;
}

/** Converts an RHF field value into a string for a native input. */
export function toInputValue(value: unknown): string {
  return value === null || value === undefined ? "" : String(value);
}
