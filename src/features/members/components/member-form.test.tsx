import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { membersApi } from "../client/members.api";
import { MemberForm } from "./member-form";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => router }));

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const created = {
  id: 12,
  fullName: "Mona Ali",
  email: "mona@example.com",
  role: "MEMBER",
  status: "ACTIVE",
  phone: null,
  preferredLanguage: "en",
  createdAt: "2026-01-01T00:00:00.000Z",
};

function stubApi(response: () => Response) {
  const fetchMock = vi.fn(async () => response());
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderForm(oldData?: Parameters<typeof MemberForm>[0]["oldData"]) {
  return renderWithIntl(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemberForm endpoint={oldData ? membersApi.update : membersApi.create} oldData={oldData} />
    </QueryClientProvider>,
  );
}

async function fillCreateForm(
  user: ReturnType<typeof userEvent.setup>,
  email = "  Mona@Example.COM ",
) {
  await user.type(screen.getByLabelText(/^Full name/), "  Mona Ali ");
  await user.type(screen.getByLabelText(/^Email/), email);
  await user.click(screen.getByRole("combobox", { name: /^Preferred language/ }));
  await user.click(await screen.findByRole("option", { name: "English" }));
  await user.type(screen.getByLabelText(/^Initial password/), "Secret123");
}

beforeEach(() => {
  installDomPolyfills();
  router.push.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("MemberForm", () => {
  it("sends the schema output and opens the new member's profile", async () => {
    const fetchMock = stubApi(() => json(created, 201));
    const user = userEvent.setup();
    renderForm();
    await fillCreateForm(user);
    await user.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/members");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      fullName: "Mona Ali",
      email: "mona@example.com",
      phone: null,
      preferredLanguage: "en",
      password: "Secret123",
    });
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/staff/members/12"));
  });

  it("does not submit a weak password", async () => {
    const fetchMock = stubApi(() => json(created, 201));
    const user = userEvent.setup();
    renderForm();
    await fillCreateForm(user);
    await user.clear(screen.getByLabelText(/^Initial password/));
    await user.type(screen.getByLabelText(/^Initial password/), "short");
    await user.click(screen.getByRole("button", { name: "Create" }));
    expect(
      await screen.findAllByText("Use 8–72 characters with at least one letter and one digit"),
    ).not.toHaveLength(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows EMAIL_TAKEN on the email field and in the form alert", async () => {
    stubApi(() =>
      json(
        { statusCode: 409, message: "This email is already registered.", error: "EMAIL_TAKEN" },
        409,
      ),
    );
    const user = userEvent.setup();
    renderForm();
    await fillCreateForm(user);
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findAllByText("This email is already registered.")).toHaveLength(2);
    expect(screen.getByLabelText(/^Email/)).toHaveAttribute("aria-invalid", "true");
    expect(router.push).not.toHaveBeenCalled();
  });

  it("create mode starts with defaults, the Create label and a password field", () => {
    stubApi(() => json(created, 201));
    renderForm();
    expect(screen.getByLabelText(/^Full name/)).toHaveValue("");
    expect(screen.getByLabelText(/^Initial password/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument();
  });

  it("edit mode prefills the member, shows the update label and no password field", () => {
    stubApi(() => json(created));
    renderForm({ ...created, phone: "0501234567" } as never);
    expect(screen.getByLabelText(/^Full name/)).toHaveValue("Mona Ali");
    expect(screen.getByLabelText(/^Email/)).toHaveValue("mona@example.com");
    expect(screen.getByLabelText(/^Phone/)).toHaveValue("0501234567");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Create" })).not.toBeInTheDocument();
  });

  it("edit mode has no password field and PATCHes the changed profile", async () => {
    const fetchMock = stubApi(() => json({ ...created, fullName: "Mona A." }));
    const user = userEvent.setup();
    renderForm({ ...created, role: "MEMBER", status: "ACTIVE", preferredLanguage: "en" } as never);
    expect(screen.queryByLabelText(/^Initial password/)).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText(/^Full name/));
    await user.type(screen.getByLabelText(/^Full name/), "Mona A.");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/members/12");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual({
      fullName: "Mona A.",
      email: "mona@example.com",
      phone: null,
      preferredLanguage: "en",
    });
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/staff/members/12"));
  });
});
