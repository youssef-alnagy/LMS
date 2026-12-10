"use client";

import { useTranslations } from "next-intl";
import type { z } from "zod";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useApiMutation } from "@/lib/api-client";
import { authorsApi } from "../client/authors.api";
import { createAuthorSchema, type CreateAuthorBody } from "../authors.schemas";
import type { AuthorListItem } from "../authors.types";

/** Create (no `author`) or edit an author in a dialog. */
export function AuthorFormDialog({
  open,
  author,
  onOpenChange,
}: {
  open: boolean;
  author: AuthorListItem | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("authors");
  const tc = useTranslations("common");
  const create = useApiMutation(authorsApi.create, { invalidate: [authorsApi.list] });
  const update = useApiMutation(authorsApi.update, { invalidate: [authorsApi.list] });

  const fields: FieldConfig<z.input<typeof createAuthorSchema>, CreateAuthorBody>[] = [
    { type: "text", name: "name", label: t("form.name"), maxLength: 150 },
    { type: "textarea", name: "biography", label: t("form.biography"), rows: 6, maxLength: 5000 },
  ];

  async function save(values: CreateAuthorBody) {
    if (author) {
      await update.mutateAsync({ params: { id: author.id }, body: values });
      toast.success(t("updated"));
    } else {
      await create.mutateAsync({ body: values });
      toast.success(t("created"));
    }
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{author ? t("editTitle") : t("newTitle")}</DialogTitle>
        </DialogHeader>
        <CustomForm
          key={author?.id ?? "new"}
          schema={createAuthorSchema}
          defaultValues={{ name: author?.name ?? "", biography: author?.biography ?? "" }}
          fields={fields}
          onSubmit={save}
          submitLabel={author ? tc("update") : tc("create")}
          cancel={{ onClick: () => onOpenChange(false) }}
        />
      </DialogContent>
    </Dialog>
  );
}
