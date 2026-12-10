import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { endpoint } from "@/lib/api-client";
import { msg } from "@/lib/validation/messages";
import { CustomForm } from "./custom-form";
import { renderWithIntl } from "./test-utils";

const schema = z.object({
  email: z.string().min(1, msg("validation.required")).email(msg("validation.invalidEmail")),
  name: z.string().max(20, msg("validation.maxLength", { max: 20 })).optional(),
  accept: z.boolean(),
});

const defaultValues = { email: "", name: "", accept: false };

const createEndpoint = endpoint<{ body: z.output<typeof schema>; response: { id: string } }>(
  "POST",
  "/members",
);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CustomForm", () => {
  it("derives the required mark from the schema", () => {
    renderWithIntl(
      <CustomForm
        schema={schema}
        defaultValues={defaultValues}
        fields={[
          { type: "email", name: "email", label: "Email" },
          { type: "text", name: "name", label: "Name" },
        ]}
      />,
    );
    expect(screen.getByLabelText(/^Email/)).toBeInTheDocument();
    expect(screen.getByText("(required)", { exact: false })).toBeInTheDocument();
    expect(screen.getAllByText("(required)", { exact: false })).toHaveLength(1);
  });

  it("shows translated client validation errors and does not submit", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(
      <CustomForm
        schema={schema}
        defaultValues={defaultValues}
        onSubmit={onSubmit}
        fields={[{ type: "email", name: "email", label: "Email" }]}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("This field is required")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("calls onSubmit with parsed values", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(
      <CustomForm
        schema={schema}
        defaultValues={defaultValues}
        onSubmit={onSubmit}
        submitLabel="Create member"
        fields={[
          { type: "email", name: "email", label: "Email" },
          { type: "checkbox", name: "accept", label: "Accept" },
        ]}
      />,
    );
    await user.type(screen.getByLabelText(/^Email/), "a@b.co");
    await user.click(screen.getByLabelText("Accept"));
    await user.click(screen.getByRole("button", { name: "Create member" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({ email: "a@b.co", name: "", accept: true });
  });

  it("maps server validationErrors to fields and shows the form message", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          statusCode: 400,
          message: "Invalid",
          error: "VALIDATION_ERROR",
          validationErrors: [{ field: "email", message: "validation.invalidEmail" }],
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const onError = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(
      <CustomForm
        schema={schema}
        defaultValues={{ ...defaultValues, email: "a@b.co" }}
        submitEndpoint={createEndpoint}
        onError={onError}
        fields={[{ type: "email", name: "email", label: "Email" }]}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Invalid");
    expect(screen.getByLabelText(/^Email/)).toHaveAttribute("aria-invalid", "true");
    expect(onError).toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(String(init.body))).toEqual({ email: "a@b.co", name: "", accept: false });
  });

  it("calls onSuccess with the response and shows a generic message on network failure", async () => {
    const onSuccess = vi.fn();
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "1" }), { status: 201, headers: { "Content-Type": "application/json" } }),
      ),
    );
    renderWithIntl(
      <CustomForm
        schema={schema}
        defaultValues={{ ...defaultValues, email: "a@b.co" }}
        submitEndpoint={createEndpoint}
        onSuccess={onSuccess}
        fields={[{ type: "email", name: "email", label: "Email" }]}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(onSuccess.mock.calls[0]?.[0]).toEqual({ id: "1" });

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not reach the server. Check your connection and try again.",
    );
  });
});
