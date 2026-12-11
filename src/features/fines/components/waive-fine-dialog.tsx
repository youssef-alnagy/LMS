"use client";

import { useTranslations } from "next-intl";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDisplayFormatters } from "@/features/loans/hooks/use-display-formatters";
import { waiveFineSchema, type WaiveFineBody } from "../fines.schemas";
import type { FineDto } from "../fines.types";
import { useFineActions } from "../hooks/use-fine-actions";

/**
 * Admin-only waiver (FR-35): collects the reason (3–500 characters), then asks for a final
 * confirmation before POST /fines/:id/waive. Server refusals show inside the form.
 */
export function WaiveFineDialog({
  fine,
  onOpenChange,
}: {
  fine: FineDto | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("fines.waive");
  const confirm = useConfirm();
  const display = useDisplayFormatters();
  const { waive } = useFineActions();

  const fields: FieldConfig<WaiveFineBody>[] = [
    {
      type: "textarea",
      name: "reason",
      label: t("reason"),
      placeholder: t("reasonPlaceholder"),
      rows: 4,
      maxLength: 500,
    },
  ];

  async function submit(values: WaiveFineBody) {
    if (!fine) return;
    const params = { member: fine.member.fullName, amount: display.money(fine.amount) };
    const ok = await confirm({
      title: t("confirmTitle"),
      description: t("confirmDescription", params),
      confirmLabel: t("confirm"),
      destructive: true,
    });
    if (!ok) return;
    await waive(fine, values.reason);
    onOpenChange(false);
  }

  return (
    <Dialog open={fine !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {fine ? t("description", { member: fine.member.fullName, amount: display.money(fine.amount) }) : ""}
          </DialogDescription>
        </DialogHeader>
        {fine ? (
          <CustomForm
            key={fine.id}
            schema={waiveFineSchema}
            defaultValues={{ reason: "" }}
            fields={fields}
            onSubmit={submit}
            submitLabel={t("submit")}
            cancel={{ onClick: () => onOpenChange(false) }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
