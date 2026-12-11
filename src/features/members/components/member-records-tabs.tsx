"use client";

import { useTranslations } from "next-intl";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MemberFinesTable } from "@/features/fines/components/member-fines-table";
import { MemberLoansTable } from "@/features/loans/components/member-loans-table";
import { MemberReservationsTable } from "@/features/reservations/components/member-reservations-table";

const TABS = ["currentLoans", "loanHistory", "reservations", "fines"] as const;

/** Member record tabs (staff view): loans, reservations and fines, each from its own feature. */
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
        <MemberFinesTable memberId={memberId} />
      </TabsContent>
    </Tabs>
  );
}
