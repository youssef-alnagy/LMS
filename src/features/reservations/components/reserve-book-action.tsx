"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import { UserRole } from "@/enums";
import { Link, useRouter } from "@/i18n/navigation";
import { useApiMutation } from "@/lib/api-client";
import { reservationsApi } from "../client/reservations.api";

export interface ReserveBookActionProps {
  book: { id: number; title: string; isAvailable: boolean; archived: boolean };
  /** The signed-in viewer's role, or null for a visitor. */
  viewerRole: UserRole | null;
}

/**
 * Reserve action on the book details page (FR-27): members reserve unavailable books; visitors are sent
 * to sign in; staff see nothing (they reserve on a member's behalf from the issue desk).
 */
export function ReserveBookAction({ book, viewerRole }: ReserveBookActionProps) {
  const t = useTranslations("books.details.reserve");
  const tc = useTranslations("common");
  const confirm = useConfirm();
  const router = useRouter();
  const [position, setPosition] = useState<number | null>(null);
  const mutation = useApiMutation(reservationsApi.create, { invalidate: [reservationsApi.mine] });

  if (book.archived) return null;
  if (viewerRole === UserRole.ADMIN || viewerRole === UserRole.LIBRARIAN) return null;

  if (book.isAvailable) {
    return <p className="text-muted-foreground text-sm">{t("availableHint")}</p>;
  }

  if (viewerRole === null) {
    return (
      <div className="space-y-2">
        <p className="text-muted-foreground text-sm">{t("unavailableHint")}</p>
        <Button asChild variant="outline" className="w-full">
          <Link href={`/login?next=${encodeURIComponent(`/books/${book.id}`)}`}>{t("signIn")}</Link>
        </Button>
      </div>
    );
  }

  async function reserve() {
    const ok = await confirm({
      title: t("title"),
      description: t("description", { title: book.title }),
      confirmLabel: t("confirm"),
    });
    if (!ok) return;
    try {
      const reservation = await mutation.mutateAsync({ body: { bookId: book.id } });
      const queuePosition = reservation.queuePosition ?? 1;
      setPosition(queuePosition);
      toast.success(t("success", { position: queuePosition }));
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tc("somethingWentWrong"));
    }
  }

  if (position !== null) {
    return (
      <p role="status" className="text-success-foreground text-sm font-medium">
        {t("reservedLabel", { position })}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-muted-foreground text-sm">{t("unavailableHint")}</p>
      <Button className="w-full" loading={mutation.isPending} onClick={() => void reserve()}>
        {t("button")}
      </Button>
    </div>
  );
}
