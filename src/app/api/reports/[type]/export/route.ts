import { z } from "zod";
import { UserRole } from "@/enums";
import { reportExportQuery, reportTypeSchema } from "@/features/reports/reports.schemas";
import { XLSX_CONTENT_TYPE, buildReportWorkbook, exportFilename } from "@/features/reports/server/reports.export";
import { reportsService } from "@/features/reports/server/reports.service";
import { routing, type AppLocale } from "@/i18n/routing";
import { apiHandler } from "@/lib/http/api-handler";
import { NotFoundError } from "@/lib/http/errors";

const exportParams = z.object({ type: z.string() });

/** FR-40: Excel download. `locale` (ar|en) defaults to the caller's preferred language. */
export const GET = apiHandler(
  { roles: [UserRole.ADMIN], params: exportParams, query: reportExportQuery },
  async ({ params, query, request, user }) => {
    const type = reportTypeSchema.safeParse(params.type);
    if (!type.success) throw new NotFoundError();

    const requested = request.nextUrl.searchParams.get("locale");
    const locale = (routing.locales as readonly string[]).includes(requested ?? "")
      ? (requested as AppLocale)
      : user.preferredLanguage;

    const range = { from: query.from, to: query.to };
    const buffer = await buildReportWorkbook(await reportsService.generate(type.data, range), locale);
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": XLSX_CONTENT_TYPE,
        "Content-Disposition": `attachment; filename="${exportFilename(type.data, range)}"`,
        "Cache-Control": "no-store",
      },
    });
  },
);
