import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { cache } from "react";
import { PublicHeader } from "@/components/layout/public-header";
import { BookDetailsView } from "@/features/books/components/book-details-view";
import type { BookDetails } from "@/features/books/books.types";
import { booksService } from "@/features/books/server/books.service";
import { getCurrentUser } from "@/lib/auth/current-user";
import { NotFoundError } from "@/lib/http/errors";
import { IntlScope } from "@/i18n/intl-scope";

type Props = { params: Promise<{ locale: string; id: string }> };

/** Archived books are visible to staff only, so the viewer's role decides between a book and a 404. */
const loadBook = cache(
  async (
    id: string,
  ): Promise<{ book: BookDetails; user: Awaited<ReturnType<typeof getCurrentUser>> }> => {
    if (!/^[1-9]\d{0,9}$/.test(id)) notFound();
    const user = await getCurrentUser();
    try {
      return { book: await booksService.getById(Number(id), user), user };
    } catch (error) {
      if (error instanceof NotFoundError) notFound();
      throw error;
    }
  },
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  try {
    const { book } = await loadBook(id);
    return { title: book.title };
  } catch {
    return {};
  }
}

export default async function BookDetailsPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const { book, user } = await loadBook(id);

  return (
    <IntlScope files={["books"]}>
      <div className="bg-background min-h-dvh">
        <PublicHeader user={user} />
        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <BookDetailsView book={book} viewerRole={user?.role ?? null} />
        </main>
      </div>
    </IntlScope>
  );
}
