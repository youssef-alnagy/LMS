"use client";

import { Ban, Banknote } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { FeatureTable } from "@/components/table/feature-table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FineStatus, UserRole } from "@/enums";
import { finesApi } from "../client/fines.api";
import type { FineDto } from "../fines.types";
import { useFineActions } from "../hooks/use-fine-actions";
import { useFineColumns } from "./fine-columns";
import { WaiveFineDialog } from "./waive-fine-dialog";

const VIEWS = [
  { value: "unpaid", status: FineStatus.UNPAID },
  { value: "paid", status: FineStatus.PAID },
  { value: "waived", status: FineStatus.WAIVED },
  { value: "all", status: undefined },
] as const;

function FinesList({
  status,
  canWaive,
  onWaive,
}: {
  status: FineStatus | undefined;
  canWaive: boolean;
  onWaive: (fine: FineDto) => void;
}) {
  const t = useTranslations("fines");
  const { pay, payConfirmOptions } = useFineActions();
  const columns = useFineColumns(
    ["fineNumber", "member", "book", "amount", "reason", "status", "createdAt", "paidAt"],
    ["amount", "createdAt", "paidAt"],
  );
  const isUnpaidView = status === FineStatus.UNPAID;

  return (
    <FeatureTable<FineDto>
      endpoint={finesApi.list}
      rowKey={(fine) => fine.id}
      query={{ status }}
      syncWithUrl={false}
      defaultSortBy="createdAt"
      defaultSortOrder="DESC"
      searchPlaceholder={t("staff.searchPlaceholder")}
      emptyTitle={isUnpaidView ? t("staff.emptyUnpaidTitle") : t("staff.emptyTitle")}
      emptyDescription={isUnpaidView ? t("staff.emptyUnpaidDescription") : t("staff.emptyDescription")}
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
          onClick: () => onWaive(fine),
        },
      ]}
    />
  );
}

/**
 * Staff fines desk (FR-33, FR-35): opens on the unpaid fines. Anyone on staff can record the cash
 * payment; only an Admin sees "Waive", which asks for a reason in a dialog first.
 */
export function StaffFinesTable({ role }: { role: UserRole }) {
  const t = useTranslations("fines.staff");
  const [waiving, setWaiving] = useState<FineDto | null>(null);
  const canWaive = role === UserRole.ADMIN;

  return (
    <>
      <Tabs defaultValue="unpaid" className="space-y-4">
        <div className="max-w-full overflow-x-auto">
          <TabsList aria-label={t("tabsLabel")}>
            {VIEWS.map((view) => (
              <TabsTrigger key={view.value} value={view.value}>
                {t(`views.${view.value}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {VIEWS.map((view) => (
          <TabsContent key={view.value} value={view.value}>
            <FinesList status={view.status} canWaive={canWaive} onWaive={setWaiving} />
          </TabsContent>
        ))}
      </Tabs>
      {canWaive ? (
        <WaiveFineDialog fine={waiving} onOpenChange={(open) => (open ? undefined : setWaiving(null))} />
      ) : null}
    </>
  );
}
