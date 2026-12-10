"use client";

import { useTranslations } from "next-intl";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import type { FineStatus, LoanStatus, ReservationStatus, UserStatus } from "@/enums";

type Variant = NonNullable<BadgeProps["variant"]>;

export const USER_STATUS_VARIANT: Record<UserStatus, Variant> = {
  PENDING: "warning",
  ACTIVE: "success",
  SUSPENDED: "danger",
  DEACTIVATED: "neutral",
};

export const LOAN_STATUS_VARIANT: Record<LoanStatus, Variant> = {
  ACTIVE: "info",
  OVERDUE: "danger",
  RETURNED: "neutral",
};

export const RESERVATION_STATUS_VARIANT: Record<ReservationStatus, Variant> = {
  PENDING: "warning",
  READY: "success",
  FULFILLED: "info",
  CANCELLED: "neutral",
  EXPIRED: "neutral",
};

export const FINE_STATUS_VARIANT: Record<FineStatus, Variant> = {
  UNPAID: "danger",
  PAID: "success",
  WAIVED: "neutral",
};

type StatusBadgeProps = Omit<BadgeProps, "variant" | "children">;

export function UserStatusBadge({ status, ...props }: StatusBadgeProps & { status: UserStatus }) {
  const t = useTranslations("status.user");
  return (
    <Badge variant={USER_STATUS_VARIANT[status]} {...props}>
      {t(status)}
    </Badge>
  );
}

export function LoanStatusBadge({ status, ...props }: StatusBadgeProps & { status: LoanStatus }) {
  const t = useTranslations("status.loan");
  return (
    <Badge variant={LOAN_STATUS_VARIANT[status]} {...props}>
      {t(status)}
    </Badge>
  );
}

export function ReservationStatusBadge({ status, ...props }: StatusBadgeProps & { status: ReservationStatus }) {
  const t = useTranslations("status.reservation");
  return (
    <Badge variant={RESERVATION_STATUS_VARIANT[status]} {...props}>
      {t(status)}
    </Badge>
  );
}

export function FineStatusBadge({ status, ...props }: StatusBadgeProps & { status: FineStatus }) {
  const t = useTranslations("status.fine");
  return (
    <Badge variant={FINE_STATUS_VARIANT[status]} {...props}>
      {t(status)}
    </Badge>
  );
}

/** Archived wins over availability: an archived title is never lendable. */
export function BookAvailabilityBadge({
  available,
  archived = false,
  ...props
}: StatusBadgeProps & { available: boolean; archived?: boolean }) {
  const t = useTranslations("status.book");
  if (archived) {
    return (
      <Badge variant="neutral" {...props}>
        {t("archived")}
      </Badge>
    );
  }
  return (
    <Badge variant={available ? "success" : "warning"} {...props}>
      {available ? t("available") : t("unavailable")}
    </Badge>
  );
}
