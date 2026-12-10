import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactElement, type ReactNode } from "react";
import { vi } from "vitest";
import type { MemberLookupResult } from "@/features/members/members.types";
import type { ReservationDto } from "@/features/reservations/reservations.types";
import type { LoanDto } from "./loans.types";

/** Test helpers for the circulation UI (mocked `fetch`, no server). */
export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function apiError(
  status: number,
  error: string,
  message: string,
  details?: Record<string, unknown>,
) {
  return json({ statusCode: status, error, message, details }, status);
}

export function withQueryClient(children: ReactNode): ReactElement {
  return createElement(
    QueryClientProvider,
    { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
    children,
  );
}

export const MEMBER = {
  id: 7,
  fullName: "Mona Member",
  email: "mona@example.com",
  role: "MEMBER",
  status: "ACTIVE",
  phone: null,
  preferredLanguage: "en",
  createdAt: "2026-01-01T00:00:00.000Z",
} as const;

export function lookupResult(overrides: Partial<MemberLookupResult> = {}): MemberLookupResult {
  return {
    member: MEMBER,
    activeLoans: 1,
    maxActiveLoans: 5,
    unpaidFinesTotal: "0.00",
    readyReservations: [],
    ...overrides,
  } as MemberLookupResult;
}

export function loan(overrides: Partial<LoanDto> = {}): LoanDto {
  return {
    id: 101,
    book: { id: 42, title: "Dune", isbn: "9780306406157" },
    member: { id: 7, fullName: "Mona Member" },
    issuedBy: { id: 2, fullName: "Lena Librarian" },
    issueDate: "2026-12-10",
    dueDate: "2027-01-15",
    returnDate: null,
    renewalCount: 0,
    status: "ACTIVE",
    isOverdue: false,
    ...overrides,
  };
}

export function reservation(overrides: Partial<ReservationDto> = {}): ReservationDto {
  return {
    id: 900,
    book: { id: 42, title: "Dune", isbn: "9780306406157" },
    member: { id: 7, fullName: "Mona Member" },
    reservedAt: "2026-12-10T10:00:00.000Z",
    expiresAt: null,
    status: "PENDING",
    queuePosition: 2,
    ...overrides,
  };
}

export function paginated<T>(data: T[]) {
  return { data, total: data.length, page: 1, limit: 20, totalPages: 1 };
}

export type Route = (url: URL, init?: RequestInit) => Response | Promise<Response> | undefined;

/** Stubs global fetch with the first route that answers; unknown requests fail the test loudly. */
export function stubFetch(...routes: Route[]) {
  const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input, "http://localhost");
    for (const route of routes) {
      const response = route(url, init);
      if (response) return response;
    }
    throw new Error(`Unexpected request: ${init?.method ?? "GET"} ${input}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export function callsTo(fetchMock: ReturnType<typeof stubFetch>, method: string, path: string) {
  return fetchMock.mock.calls.filter(
    ([url, init]) =>
      (init?.method ?? "GET") === method && new URL(url, "http://localhost").pathname === path,
  );
}
