// @vitest-environment node
import ExcelJS from "exceljs";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole } from "@/enums";
import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/auth/session-cookie";

/** Route-level access and export contract for the reports API (API_DESIGN §12): real handlers, mocked session and service. */
const mocks = vi.hoisted(() => {
  const range = { from: "2026-01-01", to: "2026-01-31" };
  const reports = {
    mostBorrowed: vi.fn(async () => ({ ...range, rows: [] })),
    loans: vi.fn(async () => ({ ...range, active: [], overdue: [], totals: { active: 0, overdue: 0 } })),
    finesCollected: vi.fn(async () => ({ ...range, rows: [], total: "0.00" })),
    newMembers: vi.fn(async () => ({ ...range, rows: [], count: 0 })),
    generate: vi.fn(async (type: string) => ({
      type,
      report: { ...range, rows: [], count: 0, total: "0.00", active: [], overdue: [], totals: { active: 0, overdue: 0 } },
    })),
  };
  return { resolveSession: vi.fn(), reports };
});
vi.mock("@/lib/auth/current-user", () => ({ resolveSession: mocks.resolveSession }));
vi.mock("@/lib/auth/session", async () => ({
  ...(await vi.importActual<object>("@/lib/auth/session-cookie")),
  refreshSession: vi.fn(),
}));
vi.mock("@/features/reports/server/reports.service", () => ({ reportsService: mocks.reports }));

import * as exportRoute from "./[type]/export/route";
import * as finesCollected from "./fines-collected/route";
import * as loans from "./loans/route";
import * as mostBorrowed from "./most-borrowed/route";
import * as newMembers from "./new-members/route";

type Handler = (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<Response>;
type Who = "anonymous" | UserRole;

function session(role: UserRole, preferredLanguage = "en") {
  return {
    user: { id: 5, fullName: "U", email: "u@test.local", role, preferredLanguage },
    claims: { userId: 5, role, issuedAt: Math.floor(Date.now() / 1000) },
  };
}

async function call(handler: Handler, who: Who, search: string, params: Record<string, string> = {}, language = "en") {
  mocks.resolveSession.mockResolvedValue(who === "anonymous" ? null : session(who, language));
  const request = new NextRequest(`http://localhost:3000/api/x${search}`, {
    method: "GET",
    headers: { host: "localhost:3000", cookie: `${CSRF_COOKIE}=tok`, [CSRF_HEADER]: "tok" },
  });
  return handler(request, { params: Promise.resolve(params) });
}

const RANGE = "?from=2026-01-01&to=2026-01-31";
const cases: { name: string; handler: Handler; search: string; params?: Record<string, string> }[] = [
  { name: "GET /reports/most-borrowed", handler: mostBorrowed.GET, search: RANGE },
  { name: "GET /reports/loans", handler: loans.GET, search: RANGE },
  { name: "GET /reports/fines-collected", handler: finesCollected.GET, search: RANGE },
  { name: "GET /reports/new-members", handler: newMembers.GET, search: RANGE },
  ...(["most-borrowed", "loans", "fines-collected", "new-members"] as const).map((type) => ({
    name: `GET /reports/${type}/export`,
    handler: exportRoute.GET as Handler,
    search: `${RANGE}&format=xlsx`,
    params: { type },
  })),
];

beforeEach(() => {
  mocks.resolveSession.mockReset();
  for (const spy of Object.values(mocks.reports)) spy.mockClear();
});

describe("reports route access", () => {
  for (const c of cases) {
    it(`${c.name}: 401 anonymous, 403 Librarian/Member, 200 Admin`, async () => {
      expect((await call(c.handler, "anonymous", c.search, c.params)).status).toBe(401);
      expect((await call(c.handler, UserRole.MEMBER, c.search, c.params)).status).toBe(403);
      expect((await call(c.handler, UserRole.LIBRARIAN, c.search, c.params)).status).toBe(403);
      expect((await call(c.handler, UserRole.ADMIN, c.search, c.params)).status).toBe(200);
    });
  }

  it("never reaches a service for a forbidden caller", async () => {
    for (const c of cases) {
      await call(c.handler, UserRole.LIBRARIAN, c.search, c.params);
      await call(c.handler, "anonymous", c.search, c.params);
    }
    for (const spy of Object.values(mocks.reports)) expect(spy).not.toHaveBeenCalled();
  });
});

describe("report queries", () => {
  it("reject a reversed or malformed range with 400 and validationErrors", async () => {
    const reversed = await call(loans.GET, UserRole.ADMIN, "?from=2026-02-01&to=2026-01-01");
    expect(reversed.status).toBe(400);
    expect(await reversed.json()).toMatchObject({ validationErrors: [{ field: "to" }] });
    expect((await call(newMembers.GET, UserRole.ADMIN, "?from=2026-01-01")).status).toBe(400);
    expect((await call(finesCollected.GET, UserRole.ADMIN, "?from=nope&to=2026-01-01")).status).toBe(400);
    expect((await call(mostBorrowed.GET, UserRole.ADMIN, `${RANGE}&limit=101`)).status).toBe(400);
  });

  it("pass the range and limit to the service", async () => {
    await call(mostBorrowed.GET, UserRole.ADMIN, `${RANGE}&limit=3`);
    expect(mocks.reports.mostBorrowed).toHaveBeenCalledWith({ from: "2026-01-01", to: "2026-01-31" }, 3);
    await call(mostBorrowed.GET, UserRole.ADMIN, RANGE);
    expect(mocks.reports.mostBorrowed).toHaveBeenLastCalledWith({ from: "2026-01-01", to: "2026-01-31" }, 10);
  });
});

describe("GET /reports/:type/export", () => {
  it("returns an xlsx attachment with the library file name", async () => {
    const response = await call(exportRoute.GET, UserRole.ADMIN, `${RANGE}&format=xlsx`, { type: "fines-collected" });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="lms-fines-collected-2026-01-01-2026-01-31.xlsx"',
    );
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await response.arrayBuffer());
    expect(workbook.worksheets).toHaveLength(1);
  });

  it("uses ?locale, falling back to the caller's preferred language, for the workbook", async () => {
    async function firstCell(search: string, language: string) {
      const response = await call(exportRoute.GET, UserRole.ADMIN, `${RANGE}${search}`, { type: "new-members" }, language);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await response.arrayBuffer());
      return { title: workbook.worksheets[0]!.getCell(1, 1).value, rtl: workbook.worksheets[0]!.views[0]?.rightToLeft };
    }
    expect(await firstCell("&locale=ar", "en")).toEqual({ title: "الأعضاء الجدد", rtl: true });
    expect(await firstCell("&locale=en", "ar")).toMatchObject({ title: "New members" });
    expect(await firstCell("", "ar")).toMatchObject({ title: "الأعضاء الجدد", rtl: true });
    expect(await firstCell("&locale=xx", "en")).toMatchObject({ title: "New members" });
  });

  it("answers 404 for an unknown report type and 400 for a bad range or format", async () => {
    const unknown = await call(exportRoute.GET, UserRole.ADMIN, RANGE, { type: "nope" });
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toMatchObject({ statusCode: 404, error: "NOT_FOUND" });
    const reversed = await call(exportRoute.GET, UserRole.ADMIN, "?from=2026-02-01&to=2026-01-01", { type: "loans" });
    expect(reversed.status).toBe(400);
    expect(await reversed.json()).toMatchObject({ validationErrors: [{ field: "to" }] });
    expect((await call(exportRoute.GET, UserRole.ADMIN, `${RANGE}&format=pdf`, { type: "loans" })).status).toBe(400);
  });
});
