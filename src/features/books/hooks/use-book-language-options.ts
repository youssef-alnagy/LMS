"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import type { FieldOption } from "@/components/forms/fields/field-types";
import { BOOK_LANGUAGES } from "@/constants/book-languages";

/** Book language select options with translated labels (`bookLanguages.<code>`). */
export function useBookLanguageOptions(): FieldOption[] {
  const t = useTranslations("bookLanguages");
  return useMemo(() => BOOK_LANGUAGES.map((code) => ({ value: code, label: t(code) })), [t]);
}

/** Translated label for a stored language code; unknown codes are shown as-is. */
export function useBookLanguageLabel(): (code: string) => string {
  const t = useTranslations("bookLanguages");
  return (code) => (t.has(code) ? t(code) : code);
}
