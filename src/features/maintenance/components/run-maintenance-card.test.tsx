import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { ConfirmDialogHost } from "@/components/ui/confirm-dialog";
import { Toaster } from "@/components/ui/toast";
import { apiError, callsTo, json, stubFetch, withQueryClient } from "@/features/loans/test-fixtures";
import type { MaintenanceResult } from "../maintenance.types";
import { RunMaintenanceCard } from "./run-maintenance-card";

function result(overrides: Partial<MaintenanceResult> = {}): MaintenanceResult {
  return {
    ran: true,
    overdueMarked: 3,
    overdueNotified: 2,
    dueRemindersSent: 5,
    holdsExpired: 1,
    startedAt: "2026-12-11T09:00:00.000Z",
    finishedAt: "2026-12-11T09:00:02.000Z",
    ...overrides,
  };
}

function renderCard() {
  return renderWithIntl(
    withQueryClient(
      <>
        <RunMaintenanceCard />
        <ConfirmDialogHost />
        <Toaster />
      </>,
    ),
  );
}

async function runNow() {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Run maintenance now" }));
  await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Run now" }));
}

beforeEach(() => installDomPolyfills());
afterEach(() => vi.unstubAllGlobals());

describe("RunMaintenanceCard", () => {
  it("asks first, then shows what each job did", async () => {
    const fetchMock = stubFetch((url, init) =>
      url.pathname === "/api/admin/jobs/run" && init?.method === "POST" ? json(result()) : undefined,
    );
    const user = userEvent.setup();
    renderCard();
    await user.click(screen.getByRole("button", { name: "Run maintenance now" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(callsTo(fetchMock, "POST", "/api/admin/jobs/run")).toHaveLength(0);
    await user.click(within(dialog).getByRole("button", { name: "Run now" }));

    expect(await screen.findByText("Maintenance finished")).toBeInTheDocument();
    expect(screen.getByText("Loans marked overdue").nextElementSibling).toHaveTextContent("3");
    expect(screen.getByText("Overdue notices sent").nextElementSibling).toHaveTextContent("2");
    expect(screen.getByText("Due-date reminders sent").nextElementSibling).toHaveTextContent("5");
    expect(screen.getByText("Reservation holds expired").nextElementSibling).toHaveTextContent("1");
    expect(callsTo(fetchMock, "POST", "/api/admin/jobs/run")).toHaveLength(1);
  });

  it("explains when another run holds the lock (ran=false)", async () => {
    stubFetch((url, init) =>
      url.pathname === "/api/admin/jobs/run" && init?.method === "POST"
        ? json(result({ ran: false, overdueMarked: 0, overdueNotified: 0, dueRemindersSent: 0, holdsExpired: 0 }))
        : undefined,
    );
    renderCard();
    await runNow();
    expect(await screen.findByText(/Another maintenance run is already in progress/)).toBeInTheDocument();
    expect(screen.queryByText("Maintenance finished")).not.toBeInTheDocument();
  });

  it("shows the server's message when the run fails", async () => {
    stubFetch((url, init) =>
      url.pathname === "/api/admin/jobs/run" && init?.method === "POST"
        ? apiError(500, "INTERNAL_ERROR", "Something went wrong on the server.")
        : undefined,
    );
    renderCard();
    await runNow();
    await waitFor(() => expect(screen.getByText("Something went wrong on the server.")).toBeInTheDocument());
  });
});
