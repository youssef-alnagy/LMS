import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { ConfirmDialogHost } from "@/components/ui/confirm-dialog";
import { Toaster } from "@/components/ui/toast";
import { apiError, callsTo, json, stubFetch, withQueryClient } from "@/features/loans/test-fixtures";
import type { PolicyDto } from "../policies.types";
import { PoliciesForm } from "./policies-form";

const policy: PolicyDto = {
  loanPeriodDays: 14,
  maxActiveLoans: 5,
  maxRenewals: 2,
  reservationHoldDays: 3,
  dailyFineRate: "2.00",
  fineCap: "100.00",
  updatedAt: "2026-12-01T10:00:00.000Z",
  updatedBy: { id: 1, fullName: "Ada Admin" },
};

function renderForm() {
  return renderWithIntl(
    withQueryClient(
      <>
        <PoliciesForm />
        <ConfirmDialogHost />
        <Toaster />
      </>,
    ),
  );
}

/** GET returns `current`; a PUT answers with `onPut` and updates what the next GET returns. */
function routes(onPut?: (body: Record<string, unknown>) => Response) {
  let current = policy;
  return stubFetch(
    (url, init) => (url.pathname === "/api/policies" && (init?.method ?? "GET") === "GET" ? json(current) : undefined),
    (url, init) => {
      if (url.pathname !== "/api/policies" || init?.method !== "PUT") return undefined;
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      if (onPut) return onPut(body);
      current = { ...current, ...body, updatedAt: "2026-12-11T09:00:00.000Z" } as PolicyDto;
      return json(current);
    },
  );
}

async function replaceValue(user: ReturnType<typeof userEvent.setup>, label: RegExp, value: string) {
  const field = await screen.findByLabelText(label);
  await user.clear(field);
  await user.type(field, value);
}

beforeEach(() => installDomPolyfills());
afterEach(() => vi.unstubAllGlobals());

describe("PoliciesForm", () => {
  it("shows the six stored values, the future-only note and who changed them last", async () => {
    routes();
    renderForm();
    expect(await screen.findByLabelText(/^Loan period/)).toHaveValue(14);
    expect(screen.getByLabelText(/^Maximum active loans/)).toHaveValue(5);
    expect(screen.getByLabelText(/^Maximum renewals/)).toHaveValue(2);
    expect(screen.getByLabelText(/^Reservation hold/)).toHaveValue(3);
    expect(screen.getByLabelText(/^Daily fine rate/)).toHaveValue("2.00");
    expect(screen.getByLabelText(/^Maximum fine per loan/)).toHaveValue("100.00");
    expect(screen.getByText(/future loans, renewals, reservations and fines only/)).toBeInTheDocument();
    expect(screen.getByTestId("policy-updated")).toHaveTextContent("Last updated by Ada Admin on");
  });

  it("says when the policies have never been changed", async () => {
    stubFetch((url) => (url.pathname === "/api/policies" ? json({ ...policy, updatedBy: null }) : undefined));
    renderForm();
    expect(await screen.findByText(/original values/)).toBeInTheDocument();
  });

  it("shows a loading state and then a retryable error when the policies cannot be loaded", async () => {
    stubFetch(() => apiError(500, "INTERNAL_ERROR", "Boom"));
    renderForm();
    expect(screen.getByRole("status", { name: "Loading the policies" })).toBeInTheDocument();
    expect(await screen.findByText("Could not load the policies")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("rejects a fine cap below the daily rate and out-of-range values without sending anything", async () => {
    const fetchMock = routes();
    const user = userEvent.setup();
    renderForm();
    await replaceValue(user, /^Daily fine rate/, "5.00");
    await replaceValue(user, /^Maximum fine per loan/, "4.00");
    await replaceValue(user, /^Loan period/, "0");
    await user.click(screen.getByRole("button", { name: "Save policies" }));

    expect(await screen.findByText("The fine cap must be at least the daily fine rate")).toBeInTheDocument();
    expect(screen.getByText("Must be at least 1")).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(callsTo(fetchMock, "PUT", "/api/policies")).toHaveLength(0);
  });

  it("asks for confirmation, then sends all six values and reports success", async () => {
    const fetchMock = routes();
    const user = userEvent.setup();
    renderForm();
    await replaceValue(user, /^Loan period/, "21");
    await replaceValue(user, /^Daily fine rate/, "2.5");
    await user.click(screen.getByRole("button", { name: "Save policies" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("Save the new policies?")).toBeInTheDocument();
    expect(callsTo(fetchMock, "PUT", "/api/policies")).toHaveLength(0);
    await user.click(within(dialog).getByRole("button", { name: "Save policies" }));

    await waitFor(() => expect(callsTo(fetchMock, "PUT", "/api/policies")).toHaveLength(1));
    const [, init] = callsTo(fetchMock, "PUT", "/api/policies")[0]!;
    expect(JSON.parse(String(init?.body))).toEqual({
      loanPeriodDays: 21,
      maxActiveLoans: 5,
      maxRenewals: 2,
      reservationHoldDays: 3,
      dailyFineRate: "2.50",
      fineCap: "100.00",
    });
    expect(await screen.findByText("The policies were updated.")).toBeInTheDocument();
    // The refetched values are shown (the form re-initialises from the stored policy).
    await waitFor(() => expect(screen.getByLabelText(/^Loan period/)).toHaveValue(21));
  });

  it("sends nothing when the confirmation is cancelled", async () => {
    const fetchMock = routes();
    const user = userEvent.setup();
    renderForm();
    await replaceValue(user, /^Maximum renewals/, "3");
    await user.click(screen.getByRole("button", { name: "Save policies" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(callsTo(fetchMock, "PUT", "/api/policies")).toHaveLength(0);
  });

  it("shows server validation errors on the form", async () => {
    routes(() =>
      json(
        { statusCode: 400, error: "VALIDATION_ERROR", message: "Validation failed", validationErrors: [{ field: "maxActiveLoans", message: "Must be at most 50" }] },
        400,
      ),
    );
    const user = userEvent.setup();
    renderForm();
    await replaceValue(user, /^Maximum renewals/, "3");
    await user.click(screen.getByRole("button", { name: "Save policies" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Save policies" }));
    expect(await screen.findByText("Must be at most 50")).toBeInTheDocument();
  });
});
