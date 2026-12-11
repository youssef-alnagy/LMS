"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Download, Printer } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { FormDatePicker } from "@/components/forms/fields";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dateRangeQuery } from "@/lib/validation/date-range";
import { reportExportHref } from "../client/reports.api";
import { useReport } from "../hooks/use-report";
import { REPORT_TYPES, type ReportType } from "../reports.schemas";
import { ReportBody } from "./report-body";

interface RangeValues {
  from: string;
  to: string;
}

/** A link styled as a button; a disabled button while the range is invalid (no href). */
function ActionLink({
  href,
  icon,
  newTab = false,
  children,
}: {
  href: string | null;
  icon: ReactNode;
  newTab?: boolean;
  children: ReactNode;
}) {
  if (!href) {
    return (
      <Button variant="outline" disabled leftIcon={icon}>
        {children}
      </Button>
    );
  }
  return (
    <a
      href={href}
      className={buttonVariants({ variant: "outline" })}
      {...(newTab ? { target: "_blank", rel: "noopener" } : {})}
    >
      {icon}
      {children}
    </a>
  );
}

/**
 * Admin reports (FR-39/40): a date range (validated with the same schema as the API), one tab per
 * report, and Excel / print exports of the selected report. Invalid ranges are never sent.
 */
export function ReportsView({ defaultRange }: { defaultRange: RangeValues }) {
  const t = useTranslations("reports");
  const locale = useLocale();
  const [type, setType] = useState<ReportType>("most-borrowed");
  const form = useForm<RangeValues>({
    resolver: zodResolver(dateRangeQuery),
    defaultValues: defaultRange,
    mode: "onChange",
  });
  const values = useWatch({ control: form.control });
  const parsed = dateRangeQuery.safeParse(values);
  const range = parsed.success ? parsed.data : null;
  const report = useReport(type, range);

  const query = range ? new URLSearchParams({ type, from: range.from, to: range.to }).toString() : null;
  const exportHref = range ? reportExportHref(type, range, locale) : null;
  const printHref = query ? `/${locale}/admin/reports/print?${query}` : null;

  return (
    <div className="space-y-6">
      <form
        aria-label={t("filters.label")}
        noValidate
        onSubmit={(event) => event.preventDefault()}
        className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 shadow-card md:flex-row md:items-start"
      >
        <div className="grid flex-1 gap-4 sm:grid-cols-2">
          <FormDatePicker control={form.control} name="from" label={t("filters.from")} required />
          <FormDatePicker control={form.control} name="to" label={t("filters.to")} required />
        </div>
        <div className="flex flex-wrap items-center gap-2 md:pt-[1.625rem]">
          <ActionLink href={exportHref} icon={<Download aria-hidden="true" className="size-4" />}>
            {t("actions.exportExcel")}
          </ActionLink>
          <ActionLink href={printHref} newTab icon={<Printer aria-hidden="true" className="size-4" />}>
            {t("actions.print")}
          </ActionLink>
        </div>
      </form>

      <Tabs value={type} onValueChange={(next) => setType(next as ReportType)} className="space-y-4">
        <div className="max-w-full overflow-x-auto">
          <TabsList aria-label={t("tabsLabel")}>
            {REPORT_TYPES.map((reportType) => (
              <TabsTrigger key={reportType} value={reportType}>
                {t(`tabs.${reportType}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {REPORT_TYPES.map((reportType) => (
          <TabsContent key={reportType} value={reportType}>
            {range === null ? null : (
              <ReportBody
                type={reportType}
                result={report.result}
                loading={report.isLoading}
                error={report.error}
                onRetry={report.refetch}
              />
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
