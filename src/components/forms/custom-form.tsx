"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";
import {
  useForm,
  type DefaultValues,
  type FieldPath,
  type FieldValues,
  type UseFormReturn,
} from "react-hook-form";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  isApiError,
  requester,
  type Endpoint,
  type EndpointBody,
  type EndpointParams,
  type EndpointResponse,
  type EndpointSchema,
  type RequestOptions,
} from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { translateMessage } from "@/lib/validation/messages";
import { FormFieldRenderer, type FieldConfig } from "./form-field-renderer";
import { isSchemaFieldRequired } from "./schema-required";

export type { FieldConfig } from "./form-field-renderer";
export { isSchemaFieldRequired } from "./schema-required";

type Columns = 1 | 2 | 3;

export interface FormSection<TFieldValues extends FieldValues, TTransformed> {
  title?: string;
  description?: string;
  columns?: Columns;
  fields: FieldConfig<TFieldValues, TTransformed>[];
}

type FormValues<TSchema extends z.ZodType<FieldValues, FieldValues>> = z.input<TSchema>;
type FormOutput<TSchema extends z.ZodType<FieldValues, FieldValues>> = z.output<TSchema>;

export interface CustomFormProps<
  TSchema extends z.ZodType<FieldValues, FieldValues>,
  TEndpoint extends Endpoint<EndpointSchema> = Endpoint<EndpointSchema>,
> {
  /** Zod schema; messages are translation keys (see lib/validation/messages). */
  schema: TSchema;
  defaultValues: DefaultValues<FormValues<TSchema>>;
  fields?: FieldConfig<FormValues<TSchema>, FormOutput<TSchema>>[];
  sections?: FormSection<FormValues<TSchema>, FormOutput<TSchema>>[];
  /** Grid columns (1 on mobile, N from md). Default 1. */
  columns?: Columns;
  /** Submit through the LMS requester. Server validationErrors are mapped to fields. */
  submitEndpoint?: TEndpoint;
  submitParams?: EndpointParams<TEndpoint>;
  transformValues?: (values: FormOutput<TSchema>) => EndpointBody<TEndpoint>;
  /** Used when there is no submitEndpoint. */
  onSubmit?: (
    values: FormOutput<TSchema>,
    form: UseFormReturn<FormValues<TSchema>, unknown, FormOutput<TSchema>>,
  ) => void | Promise<void>;
  onSuccess?: (
    response: EndpointResponse<TEndpoint>,
    values: FormOutput<TSchema>,
    form: UseFormReturn<FormValues<TSchema>, unknown, FormOutput<TSchema>>,
  ) => void | Promise<void>;
  onError?: (
    error: unknown,
    form: UseFormReturn<FormValues<TSchema>, unknown, FormOutput<TSchema>>,
  ) => void;
  submitLabel?: string;
  showReset?: boolean;
  resetLabel?: string;
  cancel?: { label?: string; onClick: () => void };
  disabled?: boolean;
  className?: string;
  /** Extra content rendered between the fields and the action buttons. */
  children?: ReactNode;
  actionsAlign?: "start" | "end";
  resetOnSuccess?: boolean;
  /** Bring your own form instance (must use zodResolver(schema)). */
  form?: UseFormReturn<FormValues<TSchema>, unknown, FormOutput<TSchema>>;
}

const GRID_COLS: Record<Columns, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 md:grid-cols-2",
  3: "grid-cols-1 md:grid-cols-3",
};

// Spans apply from `md:` so they never create implicit columns on phones.
const COL_SPAN: Record<1 | 2 | 3 | "full", string> = {
  1: "col-span-1",
  2: "md:col-span-2",
  3: "md:col-span-3",
  full: "col-span-full",
};

/** Booleans are never "required" (a required checkbox means "must be ticked": set `required` explicitly). */
function isRequiredByDefault(schema: z.ZodType, config: { type: string; name: string }): boolean {
  if (config.type === "checkbox" || config.type === "switch") return false;
  return isSchemaFieldRequired(schema, config.name);
}

/**
 * Form driven by a Zod schema and a declarative field list (adapted from the user's frontend toolkit).
 * Required marks come from the schema; server validation errors are mapped onto fields.
 */
export function CustomForm<
  TSchema extends z.ZodType<FieldValues, FieldValues>,
  TEndpoint extends Endpoint<EndpointSchema> = Endpoint<EndpointSchema>,
>({
  schema,
  defaultValues,
  fields,
  sections,
  columns = 1,
  submitEndpoint,
  submitParams,
  transformValues,
  onSubmit,
  onSuccess,
  onError,
  submitLabel,
  showReset = false,
  resetLabel,
  cancel,
  disabled = false,
  className,
  children,
  actionsAlign = "end",
  resetOnSuccess = false,
  form: externalForm,
}: CustomFormProps<TSchema, TEndpoint>) {
  type TValues = FormValues<TSchema>;
  type TOutput = FormOutput<TSchema>;

  const t = useTranslations();
  const formId = useId();
  const [formError, setFormError] = useState<string | null>(null);

  const internalForm = useForm<TValues, unknown, TOutput>({
    resolver: zodResolver(schema),
    defaultValues,
    mode: "onTouched",
  });
  const form = externalForm ?? internalForm;
  const { isSubmitting } = form.formState;
  const locked = disabled || isSubmitting;

  const effectiveSections: FormSection<TValues, TOutput>[] =
    sections && sections.length > 0 ? sections : [{ fields: fields ?? [] }];

  async function submit(values: TOutput) {
    setFormError(null);
    try {
      if (submitEndpoint) {
        const options = {
          params: submitParams,
          body: transformValues ? transformValues(values) : values,
        } as RequestOptions<TEndpoint>;
        const response = await requester(submitEndpoint, options);
        await onSuccess?.(response, values, form);
        if (resetOnSuccess) form.reset();
      } else {
        await onSubmit?.(values, form);
        if (resetOnSuccess) form.reset();
      }
    } catch (error) {
      if (isApiError(error)) {
        let first: string | undefined;
        for (const item of error.validationErrors) {
          form.setError(item.field as FieldPath<TValues>, { type: "server", message: item.message });
          first ??= item.field;
        }
        setFormError(
          error.statusCode === 0
            ? t("common.networkError")
            : (translateMessage(t, error.message) ?? t("common.somethingWentWrong")),
        );
        if (first) form.setFocus(first as FieldPath<TValues>);
      } else {
        setFormError(t("common.somethingWentWrong"));
      }
      onError?.(error, form);
    }
  }

  return (
    <form
      noValidate
      aria-describedby={formError ? `${formId}-error` : undefined}
      onSubmit={(event) => {
        event.stopPropagation();
        void form.handleSubmit(submit)(event);
      }}
      className={cn("flex flex-col gap-6", className)}
    >
      {formError ? (
        <div id={`${formId}-error`}>
          <Alert variant="danger">{formError}</Alert>
        </div>
      ) : null}

      {effectiveSections.map((section, sectionIndex) => (
        <section key={section.title ?? sectionIndex} className="flex flex-col gap-4">
          {section.title || section.description ? (
            <header className="flex flex-col gap-1">
              {section.title ? <h3 className="text-base font-semibold text-foreground">{section.title}</h3> : null}
              {section.description ? (
                <p className="text-sm text-muted-foreground">{section.description}</p>
              ) : null}
            </header>
          ) : null}
          <div className={cn("grid gap-4", GRID_COLS[section.columns ?? columns])}>
            {section.fields
              .filter((config) => !config.hidden)
              .map((config) => (
                <div key={config.name} className={cn("min-w-0", COL_SPAN[config.colSpan ?? 1])}>
                  <FormFieldRenderer
                    config={config}
                    form={form}
                    disabled={locked}
                    required={config.required ?? isRequiredByDefault(schema, config)}
                  />
                </div>
              ))}
          </div>
        </section>
      ))}

      {children}

      <div className={cn("flex flex-wrap items-center gap-3", actionsAlign === "end" ? "justify-end" : "justify-start")}>
        {cancel ? (
          <Button variant="ghost" onClick={cancel.onClick} disabled={isSubmitting}>
            {cancel.label ?? t("common.cancel")}
          </Button>
        ) : null}
        {showReset ? (
          <Button variant="outline" onClick={() => form.reset()} disabled={locked}>
            {resetLabel ?? t("common.reset")}
          </Button>
        ) : null}
        <Button type="submit" loading={isSubmitting} disabled={disabled}>
          {submitLabel ?? t("common.save")}
        </Button>
      </div>
    </form>
  );
}
