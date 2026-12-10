"use client";

import { useTranslations } from "next-intl";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { toast } from "@/components/ui/toast";
import { useCategoryOptions } from "@/features/categories/hooks/use-category-options";
import { useRouter } from "@/i18n/navigation";
import { useApiMutation } from "@/lib/api-client";
import { booksApi } from "../client/books.api";
import { createBookSchema, type CreateBookBody, type CreateBookInput } from "../books.schemas";
import type { BookDetails } from "../books.types";
import { useAuthorOptions } from "../hooks/use-author-options";
import { useBookLanguageOptions } from "../hooks/use-book-language-options";

const CURRENT_YEAR = new Date().getFullYear();

function defaultValuesFor(book?: BookDetails): CreateBookInput {
  return {
    title: book?.title ?? "",
    isbn: book?.isbn ?? "",
    authorIds: book ? book.authors.map((author) => String(author.id)) : [],
    categoryId: book ? String(book.category.id) : "",
    publisher: book?.publisher ?? "",
    publicationYear: book?.publicationYear ? String(book.publicationYear) : "",
    language: (book?.language as CreateBookInput["language"] | undefined) ?? "ar",
    description: book?.description ?? "",
    totalCopies: book?.totalCopies ?? 1,
  };
}

/**
 * One form for adding and editing a book (FR-07/08). Edit mode sends the full body, which PATCH
 * accepts as "any subset of the create body" (API_DESIGN §4.1).
 */
export function BookForm({ book }: { book?: BookDetails }) {
  const t = useTranslations("books");
  const tc = useTranslations("common");
  const router = useRouter();
  const authors = useAuthorOptions();
  const categories = useCategoryOptions();
  const languages = useBookLanguageOptions();
  const create = useApiMutation(booksApi.create, { invalidate: [booksApi.list] });
  const update = useApiMutation(booksApi.update, { invalidate: [booksApi.list, booksApi.get] });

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
      selectedOptions: book?.authors.map((author) => ({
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
      description: book ? t("form.totalCopiesHint") : undefined,
      inputMode: "numeric",
      min: 1,
      max: 10000,
      step: 1,
      dir: "ltr",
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

  async function save(values: CreateBookBody) {
    if (book) {
      await update.mutateAsync({ params: { id: book.id }, body: values });
      toast.success(t("updated"));
    } else {
      await create.mutateAsync({ body: values });
      toast.success(t("created"));
    }
    router.push("/staff/books");
  }

  return (
    <CustomForm
      schema={createBookSchema}
      defaultValues={defaultValuesFor(book)}
      fields={fields}
      columns={2}
      onSubmit={save}
      submitLabel={book ? tc("update") : tc("create")}
      cancel={{ onClick: () => router.push("/staff/books") }}
    />
  );
}
