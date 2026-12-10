import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/components/forms/test-utils";
import { LanguageSwitcher } from "./language-switcher";

const router = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/staff/books",
}));

afterEach(() => {
  vi.unstubAllGlobals();
  router.replace.mockReset();
  window.history.replaceState(null, "", "/");
});

describe("LanguageSwitcher", () => {
  it("switches to the other locale keeping path and query, without calling the API when signed out", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    window.history.replaceState(null, "", "/en/staff/books?page=2&q=x");
    renderWithIntl(<LanguageSwitcher />);
    await userEvent.click(screen.getByRole("button", { name: "Switch language" }));
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(
        { pathname: "/staff/books", query: { page: "2", q: "x" } },
        { locale: "ar" },
      ),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("persists the preferred language for a signed-in user and still navigates if saving fails", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);
    renderWithIntl(<LanguageSwitcher persist />);
    await userEvent.click(screen.getByRole("button", { name: "Switch language" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/me/profile");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body as string)).toEqual({ preferredLanguage: "ar" });
  });
});
