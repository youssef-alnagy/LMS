"use client";

import { ArrowLeft, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { DateTimeText } from "@/components/shared/date-text";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { isApiError, useApiQuery } from "@/lib/api-client";
import { authorsApi } from "../client/authors.api";
import type { AuthorDto } from "../authors.types";
import { AuthorBooksTable } from "./author-books-table";
import { AuthorMeta } from "./author-meta";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="text-foreground min-w-0 text-sm font-medium">{children}</dd>
    </div>
  );
}

function DetailsSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

/** One achievement per line; blank lines are ignored. */
function achievementItems(achievements: string | null): string[] {
  return (achievements ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function ProfileHeader({ author }: { author: AuthorDto }) {
  const t = useTranslations("authors");
  const tc = useTranslations("common");
  const initial = Array.from(author.name.trim())[0] ?? "?";

  return (
    <Card>
      <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
        <div
          aria-hidden="true"
          className="bg-primary-soft text-primary-soft-foreground flex size-16 shrink-0 items-center justify-center rounded-full text-2xl font-semibold"
        >
          {initial}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="text-foreground text-2xl font-semibold tracking-tight">
            <bdi>{author.name}</bdi>
          </h1>
          {author.nationality || author.birthYear || author.deathYear ? (
            <p className="text-muted-foreground text-sm">
              <AuthorMeta
                nationality={author.nationality}
                birthYear={author.birthYear}
                deathYear={author.deathYear}
              />
            </p>
          ) : null}
        </div>
        <Button asChild variant="outline" className="shrink-0 self-start sm:self-center">
          <Link href={`/staff/authors/${author.id}/edit`}>
            <Pencil aria-hidden="true" className="size-4" />
            {tc("edit")}
          </Link>
        </Button>
      </div>
      <dl className="border-border grid grid-cols-2 gap-4 border-t px-6 py-4 sm:grid-cols-4">
        <Fact label={t("details.books")}>
          <span className="tabular-nums">{t("booksValue", { count: author.bookCount })}</span>
        </Fact>
        <Fact label={t("details.lastUpdated")}>
          <DateTimeText value={author.updatedAt} />
        </Fact>
      </dl>
    </Card>
  );
}

/** Author profile (FR-13): identity, biography, achievements and the author's books. Empty fields are not shown. */
export function AuthorDetailsView({ id }: { id: number }) {
  const t = useTranslations("authors");
  const query = useApiQuery(authorsApi.get, { params: { id } });

  const backLink = (
    <Button asChild variant="ghost" size="sm" className="-ms-3 mb-2">
      <Link href="/staff/authors">
        <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t("backToList")}
      </Link>
    </Button>
  );

  if (query.isLoading) return <DetailsSkeleton />;
  if (query.error && isApiError(query.error) && query.error.statusCode === 404) {
    return (
      <>
        {backLink}
        <EmptyState title={t("notFoundTitle")} description={t("notFoundDescription")} />
      </>
    );
  }
  if (query.error || !query.data) {
    return <ErrorState title={t("loadError")} onRetry={() => void query.refetch()} />;
  }

  const author = query.data;
  const achievements = achievementItems(author.achievements);

  return (
    <>
      {backLink}
      <div className="space-y-6">
        <ProfileHeader author={author} />

        {author.biography || achievements.length > 0 ? (
          <div className="grid gap-6 lg:grid-cols-5">
            {author.biography ? (
              <Card className={achievements.length > 0 ? "lg:col-span-3" : "lg:col-span-5"}>
                <CardHeader>
                  <CardTitle>{t("details.biography")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-foreground max-w-3xl text-sm leading-7 whitespace-pre-line" dir="auto">
                    {author.biography}
                  </p>
                </CardContent>
              </Card>
            ) : null}
            {achievements.length > 0 ? (
              <Card className={author.biography ? "lg:col-span-2" : "lg:col-span-5"}>
                <CardHeader>
                  <CardTitle>{t("details.achievements")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {achievements.map((item, index) => (
                      <li key={`${index}-${item}`} className="flex gap-3 text-sm leading-6">
                        <span aria-hidden="true" className="bg-accent mt-2 size-1.5 shrink-0 rounded-full" />
                        <span dir="auto" className="min-w-0">
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ) : null}
          </div>
        ) : null}

        <section aria-labelledby="author-books-heading" className="space-y-4">
          <h2 id="author-books-heading" className="text-foreground text-lg font-semibold">
            {t("details.booksTitle")}
          </h2>
          <AuthorBooksTable authorId={author.id} />
        </section>
      </div>
    </>
  );
}
