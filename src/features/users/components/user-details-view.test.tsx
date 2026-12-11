import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { ConfirmDialogHost } from "@/components/ui/confirm-dialog";
import type { AuditLogDto } from "@/features/audit-log/audit-log.types";
import {
  apiError,
  callsTo,
  json,
  paginated,
  stubFetch,
  withQueryClient,
} from "@/features/loans/test-fixtures";
import type { UserDetails } from "../users.types";
import { UserDetailsView } from "./user-details-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/en/admin/users/2",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/features/members/components/member-profile-view", () => ({
  MemberProfileView: ({
    id,
    back,
    extraActions,
  }: {
    id: number;
    back?: { href: string };
    extraActions?: React.ReactNode;
  }) => (
    <div>
      <p>Member profile for {id}</p>
      <p>Back to {back?.href}</p>
      {extraActions}
    </div>
  ),
}));

const base: UserDetails = {
  id: 2,
  fullName: "Lena Librarian",
  email: "lena@library.local",
  role: "LIBRARIAN",
  status: "ACTIVE",
  phone: "0100 111 2222",
  preferredLanguage: "en",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-02-01T00:00:00.000Z",
};

const actor = {
  id: 2,
  fullName: "Lena Librarian",
  email: "lena@library.local",
  role: "LIBRARIAN" as const,
  status: "ACTIVE" as const,
};
const entry: AuditLogDto = {
  id: 1,
  action: "LOAN_ISSUED",
  actor,
  entityType: "loan",
  entityId: 101,
  details: { memberId: 7, bookId: 42, dueDate: "2026-12-24" },
  createdAt: "2026-12-08T10:00:00.000Z",
};

function routes(user: Response | UserDetails = base) {
  return stubFetch(
    (url) =>
      url.pathname === `/api/users/${base.id}`
        ? user instanceof Response
          ? user
          : json(user)
        : undefined,
    (url) => {
      if (url.pathname !== "/api/audit-logs") return undefined;
      const action = url.searchParams.get("action");
      return json({
        ...paginated(action === "LOAN_RETURNED" ? [] : [entry]),
        total: action ? (action === "LOAN_ISSUED" ? 4 : 5) : 9,
      });
    },
  );
}

const renderView = (currentUserId = 1) =>
  renderWithIntl(
    withQueryClient(
      <>
        <UserDetailsView id={2} currentUserId={currentUserId} />
        <ConfirmDialogHost />
      </>,
    ),
  );

beforeEach(installDomPolyfills);
afterEach(() => vi.unstubAllGlobals());

describe("UserDetailsView", () => {
  it("shows a librarian's account info and their recorded activity, scoped to that actor", async () => {
    const fetchMock = routes();
    renderView();
    expect(await screen.findByRole("heading", { name: "Lena Librarian" })).toBeInTheDocument();
    expect(screen.getByText("lena@library.local")).toBeInTheDocument();
    expect(screen.getByText("0100 111 2222")).toBeInTheDocument();
    expect(screen.getByText("Account created")).toBeInTheDocument();
    expect(screen.getByText("Last updated")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      "/admin/users/2/edit",
    );

    const table = await screen.findByRole("table");
    await waitFor(() => expect(within(table).getAllByRole("row")).toHaveLength(2));
    expect(within(table).getByText("Book issued")).toBeInTheDocument();
    expect(within(table).getByRole("link", { name: /Member 7/ })).toHaveAttribute(
      "href",
      "/staff/members/7",
    );
    expect(within(table).getByRole("link", { name: /Book 42/ })).toHaveAttribute(
      "href",
      "/books/42",
    );
    expect(within(table).queryByText("Performed by")).not.toBeInTheDocument();
    expect(screen.getByText(/Other actions are not logged/)).toBeInTheDocument();

    const urls = callsTo(fetchMock, "GET", "/api/audit-logs").map(
      ([url]) => new URL(String(url), "http://localhost"),
    );
    expect(urls.every((url) => url.searchParams.get("actorId") === "2")).toBe(true);
    expect(urls.some((url) => url.searchParams.get("action") === "LOAN_ISSUED")).toBe(true);
    // The fixed-actor table must not fetch the actor options (users list).
    expect(callsTo(fetchMock, "GET", "/api/users")).toHaveLength(0);
    expect(screen.getByText("Books issued")).toBeInTheDocument();
    expect(await screen.findByText("4")).toBeInTheDocument(); // issued
    expect(screen.getByText("5")).toBeInTheDocument(); // returned
    expect(screen.getByText("9")).toBeInTheDocument(); // all recorded
  });

  it("renders the existing member profile for a member, with account actions", async () => {
    routes({ ...base, role: "MEMBER", fullName: "Mo Member" });
    renderView();
    expect(await screen.findByText("Member profile for 2")).toBeInTheDocument();
    expect(screen.getByText("Back to /admin/users")).toBeInTheDocument();
    // Only the role action is added: status actions come from the member profile itself.
    expect(screen.getByRole("button", { name: "Change role" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Deactivate" })).not.toBeInTheDocument();
    expect(screen.queryByText("Activity history")).not.toBeInTheDocument();
    // Members are edited on their own profile page, not through the staff form.
    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
  });

  it("hides role and status actions on your own account", async () => {
    routes();
    renderView(2);
    expect(await screen.findByText("This is your account")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change role" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Deactivate" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit" })).toBeInTheDocument();
  });

  it("confirms before deactivating", async () => {
    const fetchMock = stubFetch(
      (url, init) =>
        url.pathname === "/api/users/2/status" && init?.method === "PATCH"
          ? json({ ...base, status: "DEACTIVATED" })
          : undefined,
      (url) => (url.pathname === "/api/users/2" ? json(base) : undefined),
      (url) => (url.pathname === "/api/audit-logs" ? json(paginated([])) : undefined),
    );
    const user = userEvent.setup();
    renderView();
    await user.click(await screen.findByRole("button", { name: "Deactivate" }));
    expect(callsTo(fetchMock, "PATCH", "/api/users/2/status")).toHaveLength(0);
    // While the confirmation is open the page behind it is aria-hidden, so this is the dialog button.
    await user.click(await screen.findByRole("button", { name: "Deactivate" }));
    await waitFor(() => expect(callsTo(fetchMock, "PATCH", "/api/users/2/status")).toHaveLength(1));
  });

  it("shows a not-found state for an unknown account", async () => {
    routes(apiError(404, "Not Found", "USER_NOT_FOUND"));
    renderView();
    expect(await screen.findByText("Account not found")).toBeInTheDocument();
  });
});
