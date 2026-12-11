"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { toast } from "@/components/ui/toast";
import { useRouter } from "@/i18n/navigation";
import type { authorsApi } from "../client/authors.api";
import { createAuthorSchema, type CreateAuthorBody, type CreateAuthorInput } from "../authors.schemas";
import type { AuthorDto } from "../authors.types";

const CURRENT_YEAR = new Date().getFullYear();

/** Form values for an author: the record when editing, the create defaults otherwise. */
export function toAuthorFormValues(oldData?: AuthorDto): CreateAuthorInput {
  return {
    name: oldData?.name ?? "",
    nationality: oldData?.nationality ?? "",
    birthYear: oldData?.birthYear ? String(oldData.birthYear) : "",
    deathYear: oldData?.deathYear ? String(oldData.deathYear) : "",
    biography: oldData?.biography ?? "",
    achievements: oldData?.achievements ?? "",
  };
}

/**
 * One form for adding (`endpoint = authorsApi.create`) and editing (`authorsApi.update` + `oldData`)
 * an author (FR-13). Success opens the author's details page.
 */
export function AuthorForm({
  endpoint,
  oldData,
}: {
  endpoint: typeof authorsApi.create | typeof authorsApi.update;
  /** The author being edited; absent on the create page. */
  oldData?: AuthorDto;
}) {
  const t = useTranslations("authors");
  const tc = useTranslations("common");
  const router = useRouter();
  const queryClient = useQueryClient();
  const isEdit = Boolean(oldData);

  const fields: FieldConfig<CreateAuthorInput, CreateAuthorBody>[] = [
    { type: "text", name: "name", label: t("form.name"), maxLength: 150, autoComplete: "off" },
    { type: "text", name: "nationality", label: t("form.nationality"), maxLength: 100, autoComplete: "off" },
    {
      type: "number",
      name: "birthYear",
      label: t("form.birthYear"),
      inputMode: "numeric",
      min: 1,
      max: CURRENT_YEAR,
      dir: "ltr",
    },
    {
      type: "number",
      name: "deathYear",
      label: t("form.deathYear"),
      inputMode: "numeric",
      min: 1,
      max: CURRENT_YEAR,
      dir: "ltr",
    },
    { type: "textarea", name: "biography", label: t("form.biography"), rows: 6, maxLength: 5000, colSpan: "full" },
    {
      type: "textarea",
      name: "achievements",
      label: t("form.achievements"),
      description: t("form.achievementsHint"),
      rows: 5,
      maxLength: 5000,
      colSpan: "full",
    },
  ];

  return (
    <CustomForm
      schema={createAuthorSchema}
      defaultValues={toAuthorFormValues(oldData)}
      fields={fields}
      columns={2}
      submitEndpoint={endpoint}
      submitParams={(oldData ? { id: oldData.id } : undefined) as never}
      submitLabel={isEdit ? tc("update") : tc("create")}
      onSuccess={async (saved) => {
        await queryClient.invalidateQueries();
        toast.success(isEdit ? t("updated") : t("created"));
        router.push(`/staff/authors/${(saved as AuthorDto).id}`);
      }}
      cancel={{ onClick: () => router.back() }}
    />
  );
}
