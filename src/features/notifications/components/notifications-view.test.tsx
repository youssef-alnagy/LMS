import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { Toaster } from "@/components/ui/toast";
import { callsTo, json, paginated, stubFetch, withQueryClient } from "@/features/loans/test-fixtures";
import type { NotificationDto } from "../notifications.types";
import { NotificationsView } from "./notifications-view";

const push = vi.fn();
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push }) }));

function notification(overrides: Partial<NotificationDto> = {}): NotificationDto {
  return {
    id: 1,
    type: "RESERVATION_READY",
    message: "“Dune” is ready for pickup.",
    link: "/my/reservations",
    isRead: false,
    createdAt: "2026-12-10T10:00:00.000Z",
    ...overrides,
  };
}

function routes(items: NotificationDto[]) {
  return stubFetch(
    (url) => (url.pathname === "/api/me/notifications/unread-count" ? json({ count: 1 }) : undefined),
    (url) => (url.pathname === "/api/me/notifications" ? json(paginated(items)) : undefined),
    (url, init) =>
      url.pathname.startsWith("/api/me/notifications/") && init?.method === "POST"
        ? new Response(null, { status: 204 })
        : undefined,
  );
}

beforeEach(() => {
  installDomPolyfills();
  push.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("NotificationsView", () => {
  it("marks a notification read and navigates to its link when clicked", async () => {
    const fetchMock = routes([notification()]);
    const user = userEvent.setup();
    renderWithIntl(withQueryClient(<NotificationsView />));
    await user.click(await screen.findByRole("button", { name: /is ready for pickup/ }));
    await waitFor(() => expect(callsTo(fetchMock, "POST", "/api/me/notifications/1/read")).toHaveLength(1));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/my/reservations"));
  });

  it("does not call mark-read for an already read notification, and ignores external links", async () => {
    const fetchMock = routes([notification({ isRead: true, link: "https://evil.example" })]);
    const user = userEvent.setup();
    renderWithIntl(withQueryClient(<NotificationsView />));
    await user.click(await screen.findByRole("button", { name: /is ready for pickup/ }));
    expect(callsTo(fetchMock, "POST", "/api/me/notifications/1/read")).toHaveLength(0);
    expect(push).not.toHaveBeenCalled();
  });

  it("filters to unread only and marks everything read", async () => {
    const fetchMock = routes([notification()]);
    const user = userEvent.setup();
    renderWithIntl(
      withQueryClient(
        <>
          <NotificationsView />
          <Toaster />
        </>,
      ),
    );
    await screen.findByRole("button", { name: /is ready for pickup/ });

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(screen.getByRole("checkbox", { name: "Unread only" }));
    await waitFor(() =>
      expect(callsTo(fetchMock, "GET", "/api/me/notifications").some(([url]) => String(url).includes("unreadOnly=true"))).toBe(
        true,
      ),
    );

    await user.click(screen.getByRole("button", { name: "Mark all as read" }));
    await waitFor(() => expect(callsTo(fetchMock, "POST", "/api/me/notifications/read-all")).toHaveLength(1));
    expect(await screen.findByText("All notifications were marked as read.")).toBeInTheDocument();
  });

  it("shows an empty state", async () => {
    routes([]);
    renderWithIntl(withQueryClient(<NotificationsView />));
    expect(await screen.findByText("No notifications yet")).toBeInTheDocument();
  });
});
