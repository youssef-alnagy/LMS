import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CirculationDialogsProvider,
  useCirculationDialogs,
  useOptionalCirculationDialogs,
} from "./circulation-dialogs-provider";

const replace = vi.fn();
let search = "";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(search) }));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/staff",
}));
vi.mock("./issue-dialog", () => ({
  IssueDialog: ({ open, memberId }: { open: boolean; memberId?: number }) =>
    open ? <div role="dialog" aria-label="issue" data-member={memberId ?? "none"} /> : null,
}));
vi.mock("./return-dialog", () => ({
  ReturnDialog: ({ open, memberId }: { open: boolean; memberId?: number }) =>
    open ? <div role="dialog" aria-label="return" data-member={memberId ?? "none"} /> : null,
}));

afterEach(() => {
  cleanup();
  search = "";
  replace.mockClear();
});

function Buttons() {
  const dialogs = useCirculationDialogs();
  return (
    <>
      <button onClick={() => dialogs.openIssue()}>open issue</button>
      <button onClick={() => dialogs.openReturn()}>open return</button>
      <button onClick={() => dialogs.openIssue({ memberId: 7 })}>open issue for member</button>
      <button onClick={() => dialogs.openReturn({ memberId: 7 })}>open return for member</button>
      <button onClick={dialogs.openIssue as unknown as () => void}>open issue with event</button>
    </>
  );
}

describe("CirculationDialogsProvider", () => {
  it("opens one dialog at a time from openIssue / openReturn", async () => {
    const user = userEvent.setup();
    render(
      <CirculationDialogsProvider>
        <Buttons />
      </CirculationDialogsProvider>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByText("open issue"));
    expect(screen.getByRole("dialog", { name: "issue" })).toBeInTheDocument();
    await user.click(screen.getByText("open return"));
    expect(screen.queryByRole("dialog", { name: "issue" })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "return" })).toBeInTheDocument();
  });

  it("presets the member when opened from the member page, and not otherwise", async () => {
    const user = userEvent.setup();
    render(
      <CirculationDialogsProvider>
        <Buttons />
      </CirculationDialogsProvider>,
    );
    await user.click(screen.getByText("open issue"));
    expect(screen.getByRole("dialog", { name: "issue" })).toHaveAttribute("data-member", "none");
    await user.click(screen.getByText("open issue for member"));
    expect(screen.getByRole("dialog", { name: "issue" })).toHaveAttribute("data-member", "7");
    await user.click(screen.getByText("open return for member"));
    expect(screen.getByRole("dialog", { name: "return" })).toHaveAttribute("data-member", "7");
    await user.click(screen.getByText("open return"));
    expect(screen.getByRole("dialog", { name: "return" })).toHaveAttribute("data-member", "none");
  });

  it("ignores a click event passed as the options (no preset member)", async () => {
    const user = userEvent.setup();
    render(
      <CirculationDialogsProvider>
        <Buttons />
      </CirculationDialogsProvider>,
    );
    await user.click(screen.getByText("open issue with event"));
    expect(screen.getByRole("dialog", { name: "issue" })).toHaveAttribute("data-member", "none");
  });

  it("opens the dialog named by ?action= and removes the parameter", () => {
    search = "action=return&status=OVERDUE";
    render(
      <CirculationDialogsProvider>
        <Buttons />
      </CirculationDialogsProvider>,
    );
    expect(screen.getByRole("dialog", { name: "return" })).toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith("/staff?status=OVERDUE");
  });

  it("ignores an unknown action", () => {
    search = "action=bogus";
    render(
      <CirculationDialogsProvider>
        <Buttons />
      </CirculationDialogsProvider>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("is optional for screens without the provider", () => {
    function Probe() {
      return <span>{useOptionalCirculationDialogs() === null ? "none" : "some"}</span>;
    }
    render(<Probe />);
    expect(screen.getByText("none")).toBeInTheDocument();
  });
});
