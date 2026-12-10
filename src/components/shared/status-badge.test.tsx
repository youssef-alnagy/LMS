import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/components/ui/test-utils";
import {
  BookAvailabilityBadge,
  FineStatusBadge,
  LoanStatusBadge,
  ReservationStatusBadge,
  UserStatusBadge,
} from "./status-badge";

describe("status badges", () => {
  it("maps loan statuses to variants", () => {
    renderWithIntl(
      <>
        <LoanStatusBadge status="OVERDUE" />
        <LoanStatusBadge status="ACTIVE" />
        <LoanStatusBadge status="RETURNED" />
      </>,
    );
    expect(screen.getByText("Overdue").className).toContain("bg-danger-soft");
    expect(screen.getByText("On loan").className).toContain("bg-info-soft");
    expect(screen.getByText("Returned").className).toContain("bg-surface-sunken");
  });

  it("maps fine statuses", () => {
    renderWithIntl(
      <>
        <FineStatusBadge status="UNPAID" />
        <FineStatusBadge status="PAID" />
        <FineStatusBadge status="WAIVED" />
      </>,
    );
    expect(screen.getByText("Unpaid").className).toContain("bg-danger-soft");
    expect(screen.getByText("Paid").className).toContain("bg-success-soft");
    expect(screen.getByText("Waived").className).toContain("bg-surface-sunken");
  });

  it("maps reservation and user statuses", () => {
    renderWithIntl(
      <>
        <ReservationStatusBadge status="READY" />
        <ReservationStatusBadge status="PENDING" />
        <UserStatusBadge status="ACTIVE" />
        <UserStatusBadge status="SUSPENDED" />
      </>,
    );
    expect(screen.getByText("Ready for pickup").className).toContain("bg-success-soft");
    expect(screen.getByText("Waiting").className).toContain("bg-warning-soft");
    expect(screen.getByText("Active").className).toContain("bg-success-soft");
    expect(screen.getByText("Suspended").className).toContain("bg-danger-soft");
  });

  it("book availability: archived wins over available", () => {
    renderWithIntl(
      <>
        <BookAvailabilityBadge available />
        <BookAvailabilityBadge available={false} />
        <BookAvailabilityBadge available archived />
      </>,
    );
    expect(screen.getByText("Available").className).toContain("bg-success-soft");
    expect(screen.getByText("Not available").className).toContain("bg-warning-soft");
    expect(screen.getByText("Archived").className).toContain("bg-surface-sunken");
  });

  it("localises labels in Arabic", () => {
    renderWithIntl(<LoanStatusBadge status="OVERDUE" />, { locale: "ar" });
    expect(screen.getByText("متأخر")).toBeInTheDocument();
  });
});
