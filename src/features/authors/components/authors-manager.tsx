"use client";

import { Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { FeatureTable } from "@/components/table/feature-table";
import { TableLink } from "@/components/table/table-link";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { authorsApi } from "../client/authors.api";
import type { AuthorListItem } from "../authors.types";
import { AuthorMeta } from "./author-meta";

/** Staff author list (FR-13): names open the profile page; New and Edit go to their own pages. */
export function AuthorsManager() {
  const t = useTranslations("authors");
  const tc = useTranslations("common");
  const router = useRouter();

  return (
    <FeatureTable<AuthorListItem>
      endpoint={authorsApi.list}
      rowKey={(author) => author.id}
      searchPlaceholder={t("searchPlaceholder")}
      emptyTitle={t("emptyTitle")}
      emptyDescription={t("emptyDescription")}
      columns={[
        {
          key: "name",
          header: t("columns.name"),
          cell: (author) => (
            <div className="min-w-0">
              <TableLink href={`/staff/authors/${author.id}`}>
                <bdi>{author.name}</bdi>
              </TableLink>
              {author.nationality || author.birthYear || author.deathYear ? (
                <p className="text-muted-foreground text-xs">
                  <AuthorMeta
                    nationality={author.nationality}
                    birthYear={author.birthYear}
                    deathYear={author.deathYear}
                  />
                </p>
              ) : null}
            </div>
          ),
        },
        {
          key: "biography",
          header: t("columns.biography"),
          // Below md the name needs the room; the excerpt is on the details page.
          className: "hidden min-w-64 max-w-lg md:table-cell",
          headerClassName: "hidden md:table-cell",
          cell: (author) =>
            author.biographyExcerpt ? (
              <p className="text-muted-foreground line-clamp-2 text-sm" dir="auto">
                {author.biographyExcerpt}
              </p>
            ) : null,
        },
        {
          key: "bookCount",
          header: t("columns.bookCount"),
          align: "end",
          cell: (author) => <span className="tabular-nums">{author.bookCount}</span>,
        },
      ]}
      rowActions={(author) => [
        {
          label: tc("edit"),
          icon: <Pencil aria-hidden="true" className="size-4" />,
          onClick: () => router.push(`/staff/authors/${author.id}/edit`),
        },
      ]}
      toolbar={
        <Button asChild>
          <Link href="/staff/authors/new">
            <Plus aria-hidden="true" className="size-4" />
            {t("new")}
          </Link>
        </Button>
      }
    />
  );
}
