/** Book languages offered in forms and filters (ISO 639-1, D-22). Labels come from `bookLanguages.<code>`. */
export const BOOK_LANGUAGES = ["ar", "en", "fr", "de", "es", "it", "tr", "fa", "ur", "other"] as const;
export type BookLanguage = (typeof BOOK_LANGUAGES)[number];
