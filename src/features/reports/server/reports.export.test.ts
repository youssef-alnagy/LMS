// @vitest-environment node
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import ar from "@/messages/ar/reports.json";
import en from "@/messages/en/reports.json";
import type { FineDto } from "@/features/fines/fines.types";
import type { LoanDto } from "@/features/loans/loans.types";
import type { UserProfile } from "@/features/users/users.types";
import type { ReportResult } from "../reports.types";
import { buildReportWorkbook, exportFilename, XLSX_CONTENT_TYPE } from "./reports.export";

const range = { from: "2026-01-01", to: "2026-01-31" };

const fine: FineDto = {
  id: 5,
  loanId: 9,
  member: { id: 7, fullName: "منى" },
  book: { id: 3, title: "Dune" },
  amount: "12.50",
  reason: "Late",
  status: "PAID",
  createdAt: "2026-01-02T10:00:00.000Z",
  paidAt: "2026-01-31T21:30:00.000Z", // 23:30 on 31 Jan in Cairo
  waivedAt: null,
  waiverReason: null,
};
const loan = (id: number, over: Partial<LoanDto> = {}): LoanDto => ({
  id,
  book: { id: 3, title: "Dune", isbn: "9780306406157" },
  member: { id: 7, fullName: "Mona" },
  issuedBy: { id: 2, fullName: "Lena" },
  issueDate: "2026-01-05",
  dueDate: "2026-01-19",
  returnDate: null,
  renewalCount: 0,
  status: "ACTIVE",
  isOverdue: false,
  ...over,
});
const member: UserProfile = {
  id: 7,
  fullName: "Mona",
  email: "mona@test.local",
  role: "MEMBER",
  status: "ACTIVE",
  phone: null,
  preferredLanguage: "ar",
  createdAt: "2026-01-04T10:00:00.000Z",
};

async function read(result: ReportResult, locale: "ar" | "en") {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load((await buildReportWorkbook(result, locale)) as unknown as ArrayBuffer);
  expect(workbook.worksheets).toHaveLength(1);
  return workbook.worksheets[0]!;
}
const rowValues = (sheet: ExcelJS.Worksheet, row: number) =>
  (sheet.getRow(row).values as ExcelJS.CellValue[]).slice(1);

describe("buildReportWorkbook", () => {
  it("writes an Arabic, right-to-left workbook with translated title, period and headers", async () => {
    const sheet = await read({ type: "fines-collected", report: { ...range, rows: [fine], total: "12.50" } }, "ar");
    expect(sheet.views[0]).toMatchObject({ rightToLeft: true });
    expect(sheet.name).toBe(ar.reports.sheets["fines-collected"]);
    expect(sheet.getCell(1, 1).value).toBe(ar.reports.titles["fines-collected"]);
    expect(sheet.getCell(2, 1).value).toBe("الفترة: من 2026-01-01 إلى 2026-01-31");
    expect(rowValues(sheet, 4)).toEqual([
      ar.reports.columns.fineNumber,
      ar.reports.columns.member,
      ar.reports.columns.book,
      ar.reports.columns.amount,
      ar.reports.columns.reason,
      ar.reports.columns.paidAt,
    ]);
  });

  it("writes an English left-to-right workbook", async () => {
    const sheet = await read({ type: "fines-collected", report: { ...range, rows: [fine], total: "12.50" } }, "en");
    expect(sheet.views[0]?.rightToLeft).toBeFalsy();
    expect(sheet.getCell(1, 1).value).toBe(en.reports.titles["fines-collected"]);
    expect(sheet.getCell(2, 1).value).toBe("Period: 2026-01-01 to 2026-01-31");
    expect(rowValues(sheet, 4)[3]).toBe("Amount");
  });

  it("stores money as 2-decimal numbers, dates as text and the paid-at instant in library time", async () => {
    const sheet = await read({ type: "fines-collected", report: { ...range, rows: [fine], total: "12.50" } }, "en");
    const amount = sheet.getCell(5, 4);
    expect(amount.value).toBe(12.5);
    expect(amount.numFmt).toBe("0.00");
    expect(sheet.getCell(5, 6).value).toBe("2026-01-31 23:30");
    // Totals row: label + money value in the amount column.
    expect(sheet.getCell(7, 1).value).toBe(en.reports.totals.collected);
    expect(sheet.getCell(7, 4).value).toBe(12.5);
  });

  it("exports loans with a translated status and the totals", async () => {
    const result: ReportResult = {
      type: "loans",
      report: {
        ...range,
        active: [loan(1)],
        overdue: [loan(2, { status: "OVERDUE", isOverdue: true })],
        totals: { active: 1, overdue: 1 },
      },
    };
    const sheet = await read(result, "ar");
    expect(rowValues(sheet, 5)).toEqual([2, "Dune", "9780306406157", "Mona", "2026-01-05", "2026-01-19", ar.reports.sections.overdue]);
    expect(sheet.getCell(6, 7).value).toBe(ar.reports.sections.active);
    expect(sheet.getCell(8, 1).value).toBe(ar.reports.totals.active);
    expect(sheet.getCell(8, 2).value).toBe(1);
  });

  it("exports most-borrowed and new-members", async () => {
    const mb = await read(
      { type: "most-borrowed", report: { ...range, rows: [{ bookId: 3, title: "Dune", isbn: "9780306406157", loanCount: 4 }] } },
      "en",
    );
    expect(rowValues(mb, 5)).toEqual([1, "Dune", "9780306406157", 4]);
    const nm = await read({ type: "new-members", report: { ...range, rows: [member], count: 1 } }, "en");
    expect(rowValues(nm, 5).slice(0, 2)).toEqual(["Mona", "mona@test.local"]);
    expect(nm.getCell(5, 4).value).toBe("2026-01-04 12:00");
  });

  it("names the file and uses the xlsx media type", () => {
    expect(exportFilename("most-borrowed", range)).toBe("lms-most-borrowed-2026-01-01-2026-01-31.xlsx");
    expect(XLSX_CONTENT_TYPE).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  });

  it("keeps the reports message namespaces identical in ar and en", () => {
    const keys = (value: unknown, prefix = ""): string[] =>
      typeof value === "object" && value !== null
        ? Object.entries(value).flatMap(([key, v]) => keys(v, `${prefix}${key}.`))
        : [prefix];
    expect(keys(ar.reports).sort()).toEqual(keys(en.reports).sort());
  });
});
