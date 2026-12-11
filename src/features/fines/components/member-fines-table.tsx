"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { FineStatus } from "@/enums";
import { FeatureTable } from "@/components/table/feature-table";
import type { Endpoint } from "@/lib/api-client";
import type { PaginatedResponse } from "@/types/api";
import { finesApi } from "../client/fines.api";
import type { MyFinesQuery } from "../fines.schemas";
import type { FineDto } from "../fines.types";
import { useFineColumns } from "./fine-columns";

/** FeatureTable has no path params, so bind the member id into a concrete endpoint. */
function memberFinesEndpoint(memberId: number) {
  return { ...finesApi.memberFines, url: `/members/${memberId}/fines` } as Endpoint<{
    query: MyFinesQuery;
    response: PaginatedResponse<FineDto>;
  }>;
}

/** Read-only fine list inside the staff member profile (payments are recorded on the fines desk). */
export function MemberFinesTable({ memberId }: { memberId: number }) {
  const t = useTranslations("fines.member");
  const tFines = useTranslations("fines");
  const tStatus = useTranslations("status.fine");
  const endpoint = useMemo(() => memberFinesEndpoint(memberId), [memberId]);
  const columns = useFineColumns(["fineNumber", "book", "amount", "reason", "status", "createdAt", "paidAt"]);
  return (
    <FeatureTable<FineDto>
      endpoint={endpoint}
      rowKey={(fine) => fine.id}
      searchable={false}
      syncWithUrl={false}
      defaultPageSize={10}
      columns={columns}
      emptyTitle={t("emptyTitle")}
      emptyDescription={t("emptyDescription")}
      filters={[
        {
          key: "status",
          label: tFines("filters.status"),
          options: Object.values(FineStatus).map((value) => ({ value, label: tStatus(value) })),
        },
      ]}
    />
  );
}
