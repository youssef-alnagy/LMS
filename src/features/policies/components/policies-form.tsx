"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { CustomForm, type FieldConfig } from "@/components/forms/custom-form";
import { DateTimeText } from "@/components/shared/date-text";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useApiMutation, useApiQuery } from "@/lib/api-client";
import { policiesApi } from "../client/policies.api";
import { updatePolicySchema, type UpdatePolicyBody, type UpdatePolicyInput } from "../policies.schemas";
import type { PolicyDto } from "../policies.types";

/** "Allowed: 1–365." stays on one line, and the range is an LTR island so it reads 1–365 in Arabic too. */
const hintTags = {
  allowed: (chunks: ReactNode) => <span className="whitespace-nowrap">{chunks}</span>,
  range: (chunks: ReactNode) => <bdi dir="ltr">{chunks}</bdi>,
};

function PolicyFormBody({ policy }: { policy: PolicyDto }) {
  const t = useTranslations("policies");
  const confirm = useConfirm();
  const update = useApiMutation(policiesApi.update, { invalidate: [policiesApi.get] });

  const integer = (name: keyof UpdatePolicyInput & string, min: number, max: number): FieldConfig<UpdatePolicyInput, UpdatePolicyBody> => ({
    type: "number",
    name,
    label: t(`fields.${name}.label`),
    description: t.rich(`fields.${name}.hint`, hintTags),
    inputMode: "numeric",
    min,
    max,
    step: 1,
    dir: "ltr",
  });
  const money = (name: "dailyFineRate" | "fineCap"): FieldConfig<UpdatePolicyInput, UpdatePolicyBody> => ({
    type: "text",
    name,
    label: t(`fields.${name}.label`),
    description: t.rich(`fields.${name}.hint`, hintTags),
    inputMode: "decimal",
    dir: "ltr",
    maxLength: 8,
  });

  async function save(values: UpdatePolicyBody) {
    const ok = await confirm({
      title: t("confirm.title"),
      description: t("confirm.description"),
      confirmLabel: t("confirm.confirm"),
    });
    if (!ok) return;
    await update.mutateAsync({ body: values });
    toast.success(t("saved"));
  }

  return (
    <CustomForm
      schema={updatePolicySchema}
      defaultValues={{
        loanPeriodDays: policy.loanPeriodDays,
        maxActiveLoans: policy.maxActiveLoans,
        maxRenewals: policy.maxRenewals,
        reservationHoldDays: policy.reservationHoldDays,
        dailyFineRate: policy.dailyFineRate,
        fineCap: policy.fineCap,
      }}
      sections={[
        {
          title: t("sections.circulation"),
          columns: 2,
          fields: [
            integer("loanPeriodDays", 1, 365),
            integer("maxActiveLoans", 1, 50),
            integer("maxRenewals", 0, 10),
            integer("reservationHoldDays", 1, 30),
          ],
        },
        { title: t("sections.fines"), columns: 2, fields: [money("dailyFineRate"), money("fineCap")] },
      ]}
      onSubmit={save}
      showReset
      submitLabel={t("save")}
    />
  );
}

/** Admin policy editor (FR-41): the six values, a confirm step, and who changed them last. */
export function PoliciesForm() {
  const t = useTranslations("policies");
  const query = useApiQuery(policiesApi.get);
  const policy = query.data;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {query.isError ? (
          <ErrorState title={t("loadError")} onRetry={() => void query.refetch()} />
        ) : !policy ? (
          <div className="space-y-4" role="status" aria-label={t("loading")}>
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : (
          <>
            <Alert variant="info">{t("futureOnly")}</Alert>
            <p className="text-muted-foreground text-sm" data-testid="policy-updated">
              {policy.updatedBy ? (
                <>
                  {t("lastUpdatedBy", { name: policy.updatedBy.fullName })} <DateTimeText value={policy.updatedAt} />
                </>
              ) : (
                t("neverUpdated")
              )}
            </p>
            {/* Remounted after each save so the form shows (and resets to) the stored values. */}
            <PolicyFormBody key={policy.updatedAt} policy={policy} />
          </>
        )}
      </CardContent>
    </Card>
  );
}
