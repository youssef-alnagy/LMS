"use client";

import { Ban, Banknote } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { FeatureTable } from "@/components/table/feature-table";
import { FineStatus, UserRole } from "@/enums";
import { finesApi } from "../client/fines.api";
import type { FineDto } from "../fines.types";
import { useFineActions } from "../hooks/use-fine-actions";
import { useFineColumns } from "./fine-columns";
import { WaiveFineDialog } from "./waive-fine-dialog";

/**
 * Staff fines desk (FR-33, FR-35): opens on the unpaid fines (the status filter defaults to
 * UNPAID; "All" shows every fine). Anyone on staff can record the cash payment; only an Admin sees
 * "Waive", which asks for a reason in a dialog first.
 */
export function StaffFinesTable({ role }: { role: UserRole }) {
  const t = useTranslations("fines");
  const tStatus = useTranslations("status.fine");
  const searchParams = useSearchParams();
  const [waiving, setWaiving] = useState<FineDto | null>(null);
  const canWaive = role === UserRole.ADMIN;
  const { pay, payConfirmOptions } = useFineActions();
  const columns = useFineColumns(
    ["fineNumber", "member", "book", "amount", "reason", "status", "createdAt", "paidAt"],
    ["amount", "createdAt", "paidAt"],
  );
  const status = searchParams.has("status") ? searchParams.get("status") : FineStatus.UNPAID;
  const isUnpaidView = status === FineStatus.UNPAID;

  return (
    <>
      <FeatureTable<FineDto>
        endpoint={finesApi.list}
        rowKey={(fine) => fine.id}
        defaultSortBy="createdAt"
        defaultSortOrder="DESC"
        searchPlaceholder={t("staff.searchPlaceholder")}
        emptyTitle={isUnpaidView ? t("staff.emptyUnpaidTitle") : t("staff.emptyTitle")}
        emptyDescription={isUnpaidView ? t("staff.emptyUnpaidDescription") : t("staff.emptyDescription")}
        filters={[
          {
            key: "status",
            label: t("filters.status"),
            defaultValue: FineStatus.UNPAID,
            options: Object.values(FineStatus).map((value) => ({ value, label: tStatus(value) })),
          },
        ]}
        columns={columns}
        rowActions={(fine) => [
          {
            label: t("pay.action"),
            icon: <Banknote aria-hidden="true" className="size-4" />,
            hidden: fine.status !== FineStatus.UNPAID,
            confirm: payConfirmOptions(fine),
            onClick: async () => {
              await pay(fine);
            },
          },
          {
            label: t("waive.action"),
            icon: <Ban aria-hidden="true" className="size-4" />,
            // Admin only (FR-35). The server enforces it too; this only hides the menu entry.
            // Not `destructive`: the dialog collects the reason and asks for the confirmation itself.
            hidden: !canWaive || fine.status !== FineStatus.UNPAID,
            onClick: () => setWaiving(fine),
          },
        ]}
      />
      {canWaive ? (
        <WaiveFineDialog fine={waiving} onOpenChange={(open) => (open ? undefined : setWaiving(null))} />
      ) : null}
    </>
  );
}
