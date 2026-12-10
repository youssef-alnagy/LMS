import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import type { UserProfile } from "../users.types";
import { ChangePasswordForm } from "./change-password-form";
import { ProfilePreferencesForm } from "./profile-preferences-form";

const replace = vi.fn();
const refresh = vi.fn();
vi.mock("@/i18n/navigation", () => ({
  usePathname: () => "/profile",
  useRouter: () => ({ replace, refresh }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh }) }));

const profile: UserProfile = {
  id: 7,
  fullName: "Mona Ali",
  email: "mona@example.com",
  role: "MEMBER",
  status: "ACTIVE",
  phone: "+201001234567",
  preferredLanguage: "en",
  createdAt: "2026-01-01T00:00:00.000Z",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  installDomPolyfills();
  replace.mockClear();
  refresh.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("ChangePasswordForm", () => {
  it("shows a mismatch error and does not submit", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderWithIntl(<ChangePasswordForm />);
    await user.type(screen.getByLabelText(/^Current password/), "OldPass123");
    await user.type(screen.getByLabelText(/^New password/), "NewPass123");
    await user.type(screen.getByLabelText(/^Confirm new password/), "Different123");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("strips confirmPassword before sending", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderWithIntl(<ChangePasswordForm />);
    await user.type(screen.getByLabelText(/^Current password/), "OldPass123");
    await user.type(screen.getByLabelText(/^New password/), "NewPass123");
    await user.type(screen.getByLabelText(/^Confirm new password/), "NewPass123");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(String(init.body))).toEqual({ currentPassword: "OldPass123", newPassword: "NewPass123" });
    await waitFor(() => expect(screen.getByLabelText(/^Current password/)).toHaveValue(""));
  });
});

describe("ProfilePreferencesForm", () => {
  it("sends only phone and preferredLanguage", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ ...profile, phone: "+201009999999" }));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderWithIntl(<ProfilePreferencesForm profile={profile} />);
    const phone = screen.getByLabelText(/^Phone/);
    await user.clear(phone);
    await user.type(phone, "+201009999999");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual({ phone: "+201009999999", preferredLanguage: "en" });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(replace).not.toHaveBeenCalled();
  });

  it("switches locale when the language changes", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ ...profile, preferredLanguage: "ar" })));
    const user = userEvent.setup();
    renderWithIntl(<ProfilePreferencesForm profile={{ ...profile, preferredLanguage: "ar" }} />);
    // Stored language (ar) differs from the active UI locale (en) → navigate to the saved locale.
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/profile", { locale: "ar" }));
  });
});
