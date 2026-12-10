"use client";

import { Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FeatureTable } from "@/components/table/feature-table";
import { Button } from "@/components/ui/button";
import { authorsApi } from "../client/authors.api";
import type { AuthorListItem } from "../authors.types";
import { AuthorFormDialog } from "./author-form-dialog";

/** Staff author list with create/edit dialog (FR-13). */
export function AuthorsManager() {
  const t = useTranslations("authors");
  const [dialog, setDialog] = useState<{ open: boolean; author: AuthorListItem | null }>({
    open: false,
    author: null,
  });

  return (
    <>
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
            cell: (a) => <span className="font-medium">{a.name}</span>,
          },
          {
            key: "bookCount",
            header: t("columns.bookCount"),
            align: "end",
            cell: (a) => a.bookCount,
          },
        ]}
        rowActions={(author) => [
          {
            label: t("edit"),
            icon: <Pencil aria-hidden="true" className="size-4" />,
            onClick: () => setDialog({ open: true, author }),
          },
        ]}
        toolbar={
          <Button
            leftIcon={<Plus aria-hidden="true" className="size-4" />}
            onClick={() => setDialog({ open: true, author: null })}
          >
            {t("new")}
          </Button>
        }
      />
      <AuthorFormDialog
        open={dialog.open}
        author={dialog.author}
        onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
      />
    </>
  );
}
