import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ConfirmDialogHost, confirm } from "./confirm-dialog";
import { renderWithIntl } from "./test-utils";

describe("confirm dialog", () => {
  it("resolves true when confirmed", async () => {
    renderWithIntl(<ConfirmDialogHost />);
    let promise: Promise<boolean> | undefined;
    act(() => {
      promise = confirm({ title: "Delete book?", confirmLabel: "Delete", destructive: true });
    });
    expect(await screen.findByRole("alertdialog", { name: "Delete book?" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await expect(promise).resolves.toBe(true);
  });

  it("resolves false when cancelled", async () => {
    renderWithIntl(<ConfirmDialogHost />);
    let promise: Promise<boolean> | undefined;
    act(() => {
      promise = confirm();
    });
    await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await expect(promise).resolves.toBe(false);
  });
});
