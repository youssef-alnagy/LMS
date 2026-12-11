"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { FormInput } from "@/components/forms/fields/form-input";
import { toast } from "@/components/ui/toast";
import { useCategoryOptions } from "@/features/categories/hooks/use-category-options";
import { useRouter } from "@/i18n/navigation";
import { booksApi } from "../client/books.api";
import { createBookSchema, type CreateBookBody, type CreateBookInput } from "../books.schemas";
import type { BookDetails } from "../books.types";
import { useAuthorOptions } from "../hooks/use-author-options";
import { useBookLanguageOptions } from "../hooks/use-book-language-options";
import { BookCover } from "./book-cover";

const CURRENT_YEAR = new Date().getFullYear();

/** Maps a stored book to form values; with no book it returns the create defaults. */
function toBookFormValues(book?: BookDetails): CreateBookInput {
  return {
    title: book?.title ?? "",
    isbn: book?.isbn ?? "",
    authorIds: book ? book.authors.map((author) => String(author.id)) : [],
    categoryId: book ? String(book.category.id) : "",
    publisher: book?.publisher ?? "",
    publicationYear: book?.publicationYear ? String(book.publicationYear) : "",
    language: (book?.language as CreateBookInput["language"] | undefined) ?? "ar",
    description: book?.description ?? "",
    coverUrl: book?.coverUrl ?? "",
    totalCopies: book?.totalCopies ?? 1,
  };
}

/** Same rule as the schema: an https URL or a local /covers/… path (a preview of anything else would be noise). */
function previewableCover(value: string | null | undefined): string | null {
  const url = (value ?? "").trim();
  if (!url || /\s/.test(url)) return null;
  if (url.startsWith("/covers/")) return url.length > 8 && !url.includes("..") ? url : null;
  return url.startsWith("https://") ? url : null;
}

/** Cover URL input with a live preview (the generated cover shows while the URL is empty or broken). */
function CoverUrlField({ form }: { form: UseFormReturn<CreateBookInput, unknown, CreateBookBody> }) {
  const t = useTranslations("books.form");
  const [coverUrl, title] = useWatch({ control: form.control, name: ["coverUrl", "title"] });
  const url = previewableCover(coverUrl);
  return (
    <div className="flex items-start gap-4">
      <div className="min-w-0 flex-1">
        <FormInput
          control={form.control}
          name="coverUrl"
          label={t("coverUrl")}
          description={t("coverUrlHint")}
          placeholder={t("coverUrlPlaceholder")}
          dir="ltr"
          inputMode="url"
          autoComplete="off"
          maxLength={500}
        />
      </div>
      <figure className="w-20 shrink-0 space-y-1.5">
        {/* key: reset the failed-image state when the URL changes */}
        <BookCover key={url ?? "none"} book={{ title: title || t("coverPreviewTitle"), coverUrl: url }} sizes="80px" />
        <figcaption className="text-muted-foreground text-center text-xs">{t("coverPreview")}</figcaption>
      </figure>
    </div>
  );
}

/**
 * One form for adding and editing a book (FR-07/08): the create page passes `booksApi.create`, the edit
 * view passes `booksApi.update` and the book as `oldData`. Edit sends the full body, which PATCH accepts
 * as "any subset of the create body" (API_DESIGN §4.1).
 */
export function BookForm({
  endpoint,
  oldData,
}: {
  endpoint: typeof booksApi.create | typeof booksApi.update;
  /** The book being edited; absent on the create page. */
  oldData?: BookDetails;
}) {
  const t = useTranslations("books");
  const tc = useTranslations("common");
  const router = useRouter();
  const queryClient = useQueryClient();
  const authors = useAuthorOptions();
  const categories = useCategoryOptions();
  const languages = useBookLanguageOptions();
  const isEdit = Boolean(oldData);

  const fields: FieldConfig<CreateBookInput, CreateBookBody>[] = [
    { type: "text", name: "title", label: t("form.title"), maxLength: 300, colSpan: 2 },
    {
      type: "text",
      name: "isbn",
      label: t("form.isbn"),
      description: t("form.isbnHint"),
      dir: "ltr",
      inputMode: "text",
      autoComplete: "off",
      maxLength: 20,
    },
    {
      type: "combobox",
      name: "authorIds",
      label: t("form.authors"),
      multiple: true,
      placeholder: t("form.authorsPlaceholder"),
      searchPlaceholder: t("form.authorsSearch"),
      emptyMessage: t("form.authorsEmpty"),
      options: authors.options,
      loading: authors.loading,
      onSearchChange: authors.onSearchChange,
      selectedOptions: oldData?.authors.map((author) => ({
        value: String(author.id),
        label: author.name,
      })),
    },
    {
      type: "select",
      name: "categoryId",
      label: t("form.category"),
      placeholder: t("form.categoryPlaceholder"),
      options: categories.options,
    },
    {
      type: "select",
      name: "language",
      label: t("form.language"),
      placeholder: t("form.languagePlaceholder"),
      options: languages,
    },
    { type: "text", name: "publisher", label: t("form.publisher"), maxLength: 200 },
    {
      type: "number",
      name: "publicationYear",
      label: t("form.publicationYear"),
      inputMode: "numeric",
      min: 1000,
      max: CURRENT_YEAR,
      dir: "ltr",
    },
    {
      type: "number",
      name: "totalCopies",
      label: t("form.totalCopies"),
      description: isEdit ? t("form.totalCopiesHint") : undefined,
      inputMode: "numeric",
      min: 1,
      max: 10000,
      step: 1,
      dir: "ltr",
    },
    {
      type: "custom",
      name: "coverUrl",
      colSpan: "full",
      render: ({ form }) => <CoverUrlField form={form} />,
    },
    {
      type: "textarea",
      name: "description",
      label: t("form.description"),
      rows: 5,
      maxLength: 5000,
      colSpan: "full",
    },
  ];

  return (
    <CustomForm
      schema={createBookSchema}
      defaultValues={toBookFormValues(oldData)}
      fields={fields}
      columns={2}
      // CustomForm types params/body per endpoint; this form serves both, so the union is narrowed once here.
      submitEndpoint={endpoint as typeof booksApi.create}
      submitParams={(oldData ? { id: oldData.id } : undefined) as undefined}
      submitLabel={isEdit ? tc("update") : tc("create")}
      onSuccess={() => {
        void queryClient.invalidateQueries();
        toast.success(isEdit ? t("updated") : t("created"));
        router.push("/staff/books");
      }}
      cancel={{ onClick: () => router.push("/staff/books") }}
    />
  );
}
