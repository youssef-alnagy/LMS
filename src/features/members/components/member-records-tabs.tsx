"use client";

import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const TABS = ["currentLoans", "loanHistory", "reservations", "fines"] as const;

function ComingSoonPanel() {
  const t = useTranslations("members.profile.tabs");
  return <EmptyState title={t("comingSoonTitle")} description={t("comingSoonDescription")} />;
}

/**
 * Member record tabs. The lists arrive with their features, so each tab is a placeholder for now;
 * every `// Phase N:` marker is where the FeatureTable (with `query={{ ... }}` for this member) goes.
 */
export function MemberRecordsTabs() {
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
        {/* Phase 7: FeatureTable over membersApi loans (scope=current) — GET /api/members/:id/loans. */}
        <ComingSoonPanel />
      </TabsContent>
      <TabsContent value="loanHistory">
        {/* Phase 7: FeatureTable over membersApi loans (scope=history) — GET /api/members/:id/loans. */}
        <ComingSoonPanel />
      </TabsContent>
      <TabsContent value="reservations">
        {/* Phase 7: FeatureTable over member reservations — GET /api/members/:id/reservations. */}
        <ComingSoonPanel />
      </TabsContent>
      <TabsContent value="fines">
        {/* Phase 8: FeatureTable over member fines — GET /api/members/:id/fines. */}
        <ComingSoonPanel />
      </TabsContent>
    </Tabs>
  );
}
