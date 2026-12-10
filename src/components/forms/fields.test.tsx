import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { CustomForm } from "./custom-form";
import { installDomPolyfills, renderWithIntl } from "./test-utils";

beforeAll(installDomPolyfills);

const options = [
  { label: "Fiction", value: "fiction" },
  { label: "History", value: "history" },
  { label: "Science", value: "science" },
];

describe("form fields", () => {
  it("toggles the password and links errors with aria-describedby", async () => {
    const user = userEvent.setup();
    const schema = z.object({ password: z.string().min(1, "validation.required") });
    renderWithIntl(
      <CustomForm
        schema={schema}
        defaultValues={{ password: "" }}
        fields={[
          {
            type: "password",
            name: "password",
            label: "Password",
            description: "Min 8",
            revealLabels: { show: "Show password", hide: "Hide password" },
          },
        ]}
      />,
    );
    const input = screen.getByLabelText(/^Password/);
    expect(input).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(input).toHaveAttribute("type", "text");
    await user.click(screen.getByRole("button", { name: "Save" }));
    const error = await screen.findByText("This field is required");
    expect(input.getAttribute("aria-describedby")).toContain(error.id);
  });

  it("submits checkbox, switch, radio, textarea and date values", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const schema = z.object({
      about: z.string(),
      agree: z.boolean(),
      active: z.boolean(),
      kind: z.string().min(1),
      due: z.string().min(1),
    });
    renderWithIntl(
      <CustomForm
        schema={schema}
        defaultValues={{ about: "", agree: false, active: false, kind: "", due: "" }}
        onSubmit={onSubmit}
        fields={[
          { type: "textarea", name: "about", label: "About" },
          { type: "checkbox", name: "agree", label: "Agree" },
          { type: "switch", name: "active", label: "Active" },
          { type: "radio", name: "kind", label: "Kind", options },
          { type: "date", name: "due", label: "Due" },
        ]}
      />,
    );
    await user.type(screen.getByLabelText("About"), "hello");
    await user.click(screen.getByLabelText("Agree"));
    const toggle = screen.getByRole("switch", { name: "Active" });
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByLabelText("History"));
    await user.type(screen.getByLabelText(/^Due/), "2026-05-01");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({
      about: "hello",
      agree: true,
      active: true,
      kind: "history",
      due: "2026-05-01",
    });
  });

  it("selects an option with FormSelect", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const schema = z.object({ category: z.string().min(1) });
    renderWithIntl(
      <CustomForm
        schema={schema}
        defaultValues={{ category: "" }}
        onSubmit={onSubmit}
        fields={[{ type: "select", name: "category", label: "Category", options }]}
      />,
    );
    const trigger = screen.getByRole("combobox", { name: /Category/ });
    expect(trigger).toHaveTextContent("Select an option");
    await user.click(trigger);
    await user.click(await screen.findByRole("option", { name: "Science" }));
    expect(trigger).toHaveTextContent("Science");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({ category: "science" });
  });

  it("selects and removes values with FormComboBox (multiple)", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const schema = z.object({ tags: z.array(z.string()).min(1, "validation.selectAtLeastOne") });
    renderWithIntl(
      <CustomForm
        schema={schema}
        defaultValues={{ tags: [] }}
        onSubmit={onSubmit}
        fields={[{ type: "combobox", name: "tags", label: "Tags", options, multiple: true }]}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Select at least one option")).toBeInTheDocument();

    await user.click(screen.getByRole("combobox", { name: /Tags/ }));
    await user.type(screen.getByPlaceholderText("Type to search…"), "sci");
    expect(screen.queryByText("Fiction")).not.toBeInTheDocument();
    await user.click(screen.getByText("Science"));
    expect(screen.getByRole("button", { name: "Remove Science" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({ tags: ["science"] });
  });

  it("selects a single value with FormComboBox and can clear it", async () => {
    const user = userEvent.setup();
    const schema = z.object({ author: z.string() });
    renderWithIntl(
      <CustomForm
        schema={schema}
        defaultValues={{ author: "" }}
        fields={[{ type: "combobox", name: "author", label: "Author", options }]}
      />,
    );
    const trigger = screen.getByRole("combobox", { name: /Author/ });
    await user.click(trigger);
    await user.click(screen.getByText("History"));
    expect(trigger).toHaveTextContent("History");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await user.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(trigger).toHaveTextContent("Select…");
  });
});
