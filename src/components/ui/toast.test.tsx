import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "./test-utils";
import { Toaster, toast } from "./toast";

describe("toast", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows a toast and dismisses it manually", async () => {
    renderWithIntl(<Toaster />);
    act(() => {
      toast.success("Saved", "All good");
    });
    expect(screen.getByRole("region", { name: "Notifications" })).toBeInTheDocument();
    expect(screen.getByText("Saved")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("auto-dismisses after about five seconds", () => {
    vi.useFakeTimers();
    renderWithIntl(<Toaster />);
    act(() => {
      toast.error("Failed");
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Failed");
    act(() => {
      vi.advanceTimersByTime(5100);
    });
    expect(screen.queryByText("Failed")).not.toBeInTheDocument();
  });
});
