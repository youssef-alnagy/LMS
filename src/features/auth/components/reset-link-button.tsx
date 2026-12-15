"use client";

import { Copy, KeyRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { DateTimeText } from "@/components/shared/date-text";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useApiMutation } from "@/lib/api-client";
import { authApi } from "../client/auth.api";

/**
 * FR-04 without e-mail (D-48): staff create a one-time password reset link and hand it to the account
 * holder (in person or by phone). The link is shown once; creating a new one invalidates the old one.
 */
export function ResetLinkButton({ userId, name, disabled }: { userId: number; name: string; disabled?: boolean }) {
  const t = useTranslations("auth.resetLink");
  const tc = useTranslations("common");
  const confirm = useConfirm();
  const create = useApiMutation(authApi.createResetLink);
  const [link, setLink] = useState<{ url: string; expiresAt: string } | null>(null);

  async function start() {
    const ok = await confirm({
      title: t("confirmTitle"),
      description: t("confirmDescription", { name }),
      confirmLabel: t("confirm"),
    });
    if (!ok) return;
    try {
      const result = await create.mutateAsync({ params: { id: userId } });
      setLink({ url: `${window.location.origin}${result.path}`, expiresAt: result.expiresAt });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tc("somethingWentWrong"));
    }
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  }

  return (
    <>
      <Button
        variant="outline"
        disabled={disabled}
        title={disabled ? t("disabledNotActive") : undefined}
        loading={create.isPending}
        leftIcon={<KeyRound className="size-4" aria-hidden />}
        onClick={() => void start()}
      >
        {t("action")}
      </Button>
      <Dialog open={link !== null} onOpenChange={(open) => !open && setLink(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description", { name })}</DialogDescription>
          </DialogHeader>
          {link ? (
            <div className="space-y-3">
              <p
                dir="ltr"
                className="border-border bg-surface-muted rounded-md border p-3 font-mono text-sm break-all select-all"
              >
                {link.url}
              </p>
              <p className="text-muted-foreground text-sm">
                {t("expires")} <DateTimeText value={link.expiresAt} />
              </p>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setLink(null)}>
              {tc("close")}
            </Button>
            <Button leftIcon={<Copy className="size-4" aria-hidden />} onClick={() => void copy()}>
              {t("copy")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
