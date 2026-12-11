import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Alert } from "@/components/ui/alert";
import { UserRole } from "@/enums";
import { PrintButton } from "@/features/reports/components/print-button";
import { ReportBody } from "@/features/reports/components/report-body";
import { reportTypeSchema } from "@/features/reports/reports.schemas";
import { reportsService } from "@/features/reports/server/reports.service";
import { Link } from "@/i18n/navigation";
import { requirePageUser } from "@/lib/auth/page-guard";
import { dateRangeQuery } from "@/lib/validation/date-range";
import { IntlScope } from "@/i18n/intl-scope";

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * FR-40 / C-11: print-optimised report. The browser's Print dialog ("Save as PDF") produces the PDF.
 * Chrome (sidebar, top bar, buttons) is hidden when printing; A4 page size via `@page`.
 */
export default async function PrintReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const query = await searchParams;
  await requirePageUser(locale, [UserRole.ADMIN], "/admin/reports");
  const t = await getTranslations("reports");
  const tApp = await getTranslations("app");
  const format = await getFormatter();

  const type = reportTypeSchema.safeParse(first(query.type));
  const range = dateRangeQuery.safeParse({ from: first(query.from), to: first(query.to) });

  if (!type.success || !range.success) {
    return (
      <div className="space-y-4">
        <Alert variant="danger" title={t("print.invalidTitle")}>
          {t("print.invalidDescription")}
        </Alert>
        <Link
          href="/admin/reports"
          className="text-primary text-sm font-medium underline-offset-4 hover:underline"
        >
          {t("print.back")}
        </Link>
      </div>
    );
  }

  const result = await reportsService.generate(type.data, range.data);
  const day = (value: string) =>
    format.dateTime(new Date(`${value}T00:00:00Z`), { dateStyle: "medium", timeZone: "UTC" });

  return (
    <IntlScope files={["reports"]}>
      <article className="space-y-6">
        <style>{"@page { size: A4; margin: 14mm; }"}</style>

        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/admin/reports"
            className="text-primary text-sm font-medium underline-offset-4 hover:underline"
          >
            {t("print.back")}
          </Link>
          <PrintButton />
        </div>
        <p className="text-muted-foreground text-sm print:hidden">{t("print.hint")}</p>

        <header className="border-foreground space-y-1 border-b pb-4">
          <p className="text-muted-foreground text-sm font-semibold">{tApp("name")}</p>
          <h1 className="text-foreground text-2xl font-semibold">{t(`titles.${type.data}`)}</h1>
          <p className="text-sm">
            {t("range", { from: day(range.data.from), to: day(range.data.to) })}
          </p>
          <p className="text-muted-foreground text-xs">
            {t("print.generatedAt", {
              date: format.dateTime(new Date(), { dateStyle: "medium", timeStyle: "short" }),
            })}
          </p>
        </header>

        <ReportBody type={type.data} result={result} variant="print" />
      </article>
    </IntlScope>
  );
}
