import "server-only";
import ExcelJS from "exceljs";
import { env } from "@/lib/config/env";
import type { AppLocale } from "@/i18n/routing";
import { serverTranslator, type ServerTranslator } from "@/lib/http/translator";
import type { ReportType } from "../reports.schemas";
import type { ReportResult } from "../reports.types";

export const XLSX_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

type Cell = string | number | null;
interface Column {
  header: string;
  width: number;
  /** Money cells are written as numbers and formatted with two decimals. */
  money?: boolean;
}
interface Sheet {
  columns: Column[];
  rows: Cell[][];
  /** Rows appended after a blank line: `[label, value]`. */
  totals: [string, Cell, boolean?][];
}

export function exportFilename(type: ReportType, range: { from: string; to: string }): string {
  return `lms-${type}-${range.from}-${range.to}.xlsx`;
}

/** An instant as `YYYY-MM-DD HH:mm` in the library timezone (Latin digits). */
function formatInstant(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: env.libraryTimezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

function buildSheet(result: ReportResult, t: ServerTranslator): Sheet {
  const col = (key: string, width: number, money = false): Column => ({ header: t(`reports.columns.${key}`), width, money });
  switch (result.type) {
    case "most-borrowed":
      return {
        columns: [col("rank", 6), col("book", 40), col("isbn", 18), col("loanCount", 18)],
        rows: result.report.rows.map((row, index) => [index + 1, row.title, row.isbn, row.loanCount]),
        totals: [],
      };
    case "loans": {
      const { active, overdue } = result.report;
      const toRow = (loan: (typeof active)[number], status: string): Cell[] => [
        loan.id,
        loan.book.title,
        loan.book.isbn,
        loan.member.fullName,
        loan.issueDate,
        loan.dueDate,
        status,
      ];
      return {
        columns: [
          col("loanNumber", 12),
          col("book", 40),
          col("isbn", 18),
          col("member", 28),
          col("issueDate", 16),
          col("dueDate", 16),
          col("status", 14),
        ],
        rows: [
          ...overdue.map((loan) => toRow(loan, t("reports.sections.overdue"))),
          ...active.map((loan) => toRow(loan, t("reports.sections.active"))),
        ],
        totals: [
          [t("reports.totals.active"), result.report.totals.active],
          [t("reports.totals.overdue"), result.report.totals.overdue],
        ],
      };
    }
    case "fines-collected":
      return {
        columns: [
          col("fineNumber", 12),
          col("member", 28),
          col("book", 40),
          col("amount", 14, true),
          col("reason", 36),
          col("paidAt", 20),
        ],
        rows: result.report.rows.map((fine) => [
          fine.id,
          fine.member.fullName,
          fine.book.title,
          Number(fine.amount),
          fine.reason,
          formatInstant(fine.paidAt),
        ]),
        totals: [[t("reports.totals.collected"), Number(result.report.total), true]],
      };
    case "new-members":
      return {
        columns: [col("name", 30), col("email", 34), col("phone", 18), col("registeredAt", 20)],
        rows: result.report.rows.map((user) => [user.fullName, user.email, user.phone ?? "", formatInstant(user.createdAt)]),
        totals: [[t("reports.totals.newMembers"), result.report.count]],
      };
  }
}

/**
 * FR-40: one-sheet Excel workbook. Title, period and headers are translated into `locale`; Arabic
 * workbooks open right-to-left. Money is a number with a 2-decimal format; dates are `YYYY-MM-DD` text.
 */
export async function buildReportWorkbook(result: ReportResult, locale: AppLocale): Promise<Buffer> {
  const t = serverTranslator(locale);
  const { columns, rows, totals } = buildSheet(result, t);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = t("app.name");
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(t(`reports.sheets.${result.type}`), {
    views: [{ rightToLeft: locale === "ar" }],
  });

  sheet.getCell(1, 1).value = t(`reports.titles.${result.type}`);
  sheet.getCell(1, 1).font = { bold: true, size: 14 };
  sheet.getCell(2, 1).value = t("reports.range", { from: result.report.from, to: result.report.to });

  const headerRow = sheet.getRow(4);
  columns.forEach((column, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = column.header;
    cell.font = { bold: true };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EEF5" } };
    sheet.getColumn(index + 1).width = column.width;
    if (column.money) sheet.getColumn(index + 1).numFmt = "0.00";
  });

  rows.forEach((values, rowIndex) => {
    const row = sheet.getRow(5 + rowIndex);
    values.forEach((value, index) => {
      const cell = row.getCell(index + 1);
      cell.value = value;
      if (columns[index]?.money) cell.numFmt = "0.00";
    });
  });

  let next = 5 + rows.length + 1;
  const moneyIndex = columns.findIndex((column) => column.money);
  for (const [label, value, money] of totals) {
    sheet.getCell(next, 1).value = label;
    sheet.getCell(next, 1).font = { bold: true };
    const valueCell = sheet.getCell(next, money && moneyIndex >= 0 ? moneyIndex + 1 : 2);
    valueCell.value = value;
    valueCell.font = { bold: true };
    if (money) valueCell.numFmt = "0.00";
    next += 1;
  }

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
