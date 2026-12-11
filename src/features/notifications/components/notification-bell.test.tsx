import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { callsTo, json, paginated, stubFetch, withQueryClient } from "@/features/loans/test-fixtures";
import type { NotificationDto } from "../notifications.types";
import { NotificationBell } from "./notification-bell";

const push = vi.fn();
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push }),
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

function notification(overrides: Partial<NotificationDto> = {}): NotificationDto {
  return {
    id: 1,
    type: "LOAN_DUE_SOON",
    message: "“Dune” is due on Jan 15, 2027.",
    link: "/my/loans",
    isRead: false,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function routes(count = 3) {
  return stubFetch(
    (url) => (url.pathname === "/api/me/notifications/unread-count" ? json({ count }) : undefined),
    (url) =>
      url.pathname === "/api/me/notifications"
        ? json(paginated([notification(), notification({ id: 2, isRead: true, message: "Old news", link: null })]))
        : undefined,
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

describe("NotificationBell", () => {
  it("shows the unread count on the badge and in the accessible name", async () => {
    routes(3);
    renderWithIntl(withQueryClient(<NotificationBell />));
    expect(await screen.findByTestId("unread-badge")).toHaveTextContent("3");
    expect(screen.getByRole("button", { name: "Notifications, 3 unread" })).toBeInTheDocument();
  });

  it("hides the badge when nothing is unread and caps large counts", async () => {
    routes(0);
    const { unmount } = renderWithIntl(withQueryClient(<NotificationBell />));
    expect(await screen.findByRole("button", { name: "Notifications" })).toBeInTheDocument();
    expect(screen.queryByTestId("unread-badge")).not.toBeInTheDocument();
    unmount();

    routes(250);
    renderWithIntl(withQueryClient(<NotificationBell />));
    expect(await screen.findByTestId("unread-badge")).toHaveTextContent("99+");
  });

  it("calls POST /me/notifications/read-all from Mark all as read", async () => {
    const fetchMock = routes(3);
    const user = userEvent.setup();
    renderWithIntl(withQueryClient(<NotificationBell />));
    await user.click(await screen.findByRole("button", { name: "Notifications, 3 unread" }));
    await user.click(await screen.findByRole("menuitem", { name: "Mark all as read" }));
    await waitFor(() => expect(callsTo(fetchMock, "POST", "/api/me/notifications/read-all")).toHaveLength(1));
  });

  it("requests the latest five, marks one read and follows its link", async () => {
    const fetchMock = routes(3);
    const user = userEvent.setup();
    renderWithIntl(withQueryClient(<NotificationBell />));
    await user.click(await screen.findByRole("button", { name: "Notifications, 3 unread" }));
    await user.click(await screen.findByRole("menuitem", { name: /is due on Jan 15, 2027/ }));

    await waitFor(() => expect(callsTo(fetchMock, "POST", "/api/me/notifications/1/read")).toHaveLength(1));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/my/loans"));
    expect(callsTo(fetchMock, "GET", "/api/me/notifications")[0]?.[0]).toContain("limit=5");
  });

  it("links to the full list", async () => {
    routes(1);
    const user = userEvent.setup();
    renderWithIntl(withQueryClient(<NotificationBell />));
    await user.click(await screen.findByRole("button", { name: "Notifications, 1 unread" }));
    expect(await screen.findByRole("menuitem", { name: "View all notifications" })).toHaveAttribute(
      "href",
      "/my/notifications",
    );
  });
});
