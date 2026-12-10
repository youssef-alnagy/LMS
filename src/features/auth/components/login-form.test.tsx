import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/components/forms/test-utils";
import { LoginForm } from "./login-form";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => router,
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  router.replace.mockReset();
  router.refresh.mockReset();
});

function user(role: "MEMBER" | "LIBRARIAN", preferredLanguage: "ar" | "en" = "en") {
  return { id: 1, fullName: "Test User", email: "t@example.com", role, status: "ACTIVE", phone: null, preferredLanguage };
}

function stubLogin(role: "MEMBER" | "LIBRARIAN", preferredLanguage: "ar" | "en" = "en") {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify(user(role, preferredLanguage)), { status: 200, headers: { "Content-Type": "application/json" } }),
    ),
  );
}

async function submit(next?: string | null) {
  const u = userEvent.setup();
  renderWithIntl(
    <QueryClientProvider client={new QueryClient()}>
      <LoginForm next={next} />
    </QueryClientProvider>,
  );
  await u.type(screen.getByLabelText(/^Email/), "t@example.com");
  await u.type(screen.getByLabelText(/^Password/), "anything");
  await u.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("LoginForm", () => {
  it("redirects to a safe next path (dropping a locale prefix) and refreshes", async () => {
    stubLogin("MEMBER");
    await submit("/en/my/loans");
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/my/loans", { locale: "en" }));
    expect(router.refresh).toHaveBeenCalled();
  });

  it("ignores an unsafe next path and uses the role home", async () => {
    stubLogin("LIBRARIAN");
    await submit("//evil.example.com");
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/staff", { locale: "en" }));
  });

  it("navigates in the user's preferred language", async () => {
    stubLogin("MEMBER", "ar");
    await submit();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/my", { locale: "ar" }));
  });

  it("shows the translated server error and does not navigate", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ statusCode: 401, message: "errors.INVALID_CREDENTIALS", error: "INVALID_CREDENTIALS" }),
          { status: 401, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
    await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect email or password.");
    expect(router.replace).not.toHaveBeenCalled();
  });
});
