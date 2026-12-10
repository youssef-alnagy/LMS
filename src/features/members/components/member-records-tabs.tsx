"use client";

import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MemberLoansTable } from "@/features/loans/components/member-loans-table";
import { MemberReservationsTable } from "@/features/reservations/components/member-reservations-table";

const TABS = ["currentLoans", "loanHistory", "reservations", "fines"] as const;

function ComingSoonPanel() {
  const t = useTranslations("members.profile.tabs");
  return <EmptyState title={t("comingSoonTitle")} description={t("comingSoonDescription")} />;
}

/**
 * Member record tabs (staff view): loans and reservations come from the circulation feature (Phase 7);
 * the fines list arrives with Phase 8 and stays a placeholder until then.
 */
export function MemberRecordsTabs({ memberId }: { memberId: number }) {
  const t = useTranslations("members.profile.tabs");
  return (
    <Tabs defaultValue="currentLoans">
      <div className="max-w-full overflow-x-auto">
        <TabsList aria-label={t("label")}>
          {TABS.map((tab) => (
            <TabsTrigger key={tab} value={tab}>
              {t(tab)}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <TabsContent value="currentLoans">
        <MemberLoansTable memberId={memberId} scope="current" />
      </TabsContent>
      <TabsContent value="loanHistory">
        <MemberLoansTable memberId={memberId} scope="history" />
      </TabsContent>
      <TabsContent value="reservations">
        <MemberReservationsTable memberId={memberId} />
      </TabsContent>
      <TabsContent value="fines">
        {/* Phase 8: FeatureTable over member fines — GET /api/members/:id/fines. */}
        <ComingSoonPanel />
      </TabsContent>
    </Tabs>
  );
}
