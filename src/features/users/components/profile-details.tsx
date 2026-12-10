import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { DateTimeText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import { UserStatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UserRole } from "@/enums";
import type { UserProfile } from "../users.types";

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-sm font-medium text-foreground">{children}</dd>
    </div>
  );
}

/** Read-only account facts (FR-20: only phone and language are editable by the user). */
export function ProfileDetails({ profile }: { profile: UserProfile }) {
  const t = useTranslations("profile");
  const tRoles = useTranslations("roles");
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("accountSection")}</CardTitle>
        <CardDescription>{t("readOnlyHint")}</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DetailRow label={t("fullName")}>{profile.fullName}</DetailRow>
          <DetailRow label={t("email")}>
            <span dir="ltr" className="inline-block">
              {profile.email}
            </span>
          </DetailRow>
          {profile.role === UserRole.MEMBER ? (
            <DetailRow label={t("memberId")}>
              <IdText value={profile.id} />
            </DetailRow>
          ) : null}
          <DetailRow label={t("role")}>{tRoles(profile.role)}</DetailRow>
          <DetailRow label={t("status")}>
            <UserStatusBadge status={profile.status} />
          </DetailRow>
          <DetailRow label={t("memberSince")}>
            <DateTimeText value={profile.createdAt} />
          </DetailRow>
        </dl>
      </CardContent>
    </Card>
  );
}
