import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { RegisterForm } from "./register-form";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

beforeAll(installDomPolyfills);
afterEach(() => vi.unstubAllGlobals());

async function fillForm(user: ReturnType<typeof userEvent.setup>, confirm: string) {
  await user.type(screen.getByLabelText(/^Full name/), "Sara Ahmed");
  await user.type(screen.getByLabelText(/^Email/), "Sara@Example.com");
  await user.type(screen.getByLabelText(/^Password/), "secret123");
  await user.type(screen.getByLabelText(/^Confirm password/), confirm);
}

describe("RegisterForm", () => {
  it("shows a mismatch error and does not call the API", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderWithIntl(<RegisterForm />);
    await fillForm(user, "different1");
    await user.click(screen.getByRole("button", { name: "Register" }));
    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("strips confirmPassword from the request and shows the pending-approval state", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: "PENDING" }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderWithIntl(<RegisterForm />);
    await fillForm(user, "secret123");
    await user.click(screen.getByRole("button", { name: "Register" }));

    expect(await screen.findByText("Registration received")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to sign in" })).toHaveAttribute("href", "/login");
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body).toEqual({
      fullName: "Sara Ahmed",
      email: "sara@example.com",
      password: "secret123",
      phone: null,
      preferredLanguage: "en",
    });
    expect(body).not.toHaveProperty("confirmPassword");
  });
});
