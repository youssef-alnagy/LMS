import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { usersApi } from "../client/users.api";
import { StaffForm } from "./staff-form";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => router }));

const created = {
  id: 21,
  fullName: "Lia Librarian",
  email: "lia@library.local",
  role: "LIBRARIAN",
  status: "ACTIVE",
  phone: null,
  preferredLanguage: "en",
  createdAt: "2026-01-01T00:00:00.000Z",
};

beforeEach(() => {
  installDomPolyfills();
  router.push.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("StaffForm", () => {
  it("starts empty, posts to /users and opens the new account's details page", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify(created), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderWithIntl(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <StaffForm endpoint={usersApi.create} />
      </QueryClientProvider>,
    );
    expect(screen.getByLabelText(/^Full name/)).toHaveValue("");
    await user.type(screen.getByLabelText(/^Full name/), "Lia Librarian");
    await user.type(screen.getByLabelText(/^Email/), "lia@library.local");
    await user.click(screen.getByRole("combobox", { name: /^Role/ }));
    await user.click(await screen.findByRole("option", { name: "Librarian" }));
    await user.type(screen.getByLabelText(/^Initial password/), "Secret123");
    await user.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/users");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toMatchObject({
      role: "LIBRARIAN",
      email: "lia@library.local",
    });
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/admin/users/21"));
  });
});
