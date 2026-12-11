import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { authorsApi } from "../client/authors.api";
import type { AuthorDto } from "../authors.types";
import { AuthorForm, toAuthorFormValues } from "./author-form";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => router }));

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const author: AuthorDto = {
  id: 7,
  name: "George Orwell",
  biography: "English novelist.",
  nationality: "English",
  birthYear: 1903,
  deathYear: 1950,
  achievements: "Animal Farm (1945)\nNineteen Eighty-Four (1949)",
  bookCount: 2,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

function stubApi(response: () => Response) {
  const fetchMock = vi.fn(async () => response());
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderForm(oldData?: AuthorDto) {
  return renderWithIntl(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthorForm endpoint={oldData ? authorsApi.update : authorsApi.create} oldData={oldData} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  installDomPolyfills();
  router.push.mockClear();
  router.back.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("toAuthorFormValues", () => {
  it("returns empty create defaults and maps a record to input strings", () => {
    expect(toAuthorFormValues()).toEqual({
      name: "",
      nationality: "",
      birthYear: "",
      deathYear: "",
      biography: "",
      achievements: "",
    });
    expect(toAuthorFormValues({ ...author, deathYear: null })).toMatchObject({ birthYear: "1903", deathYear: "" });
  });
});

describe("AuthorForm", () => {
  it("create mode: empty defaults, Create label, POSTs to /api/authors and opens the new author", async () => {
    const fetchMock = stubApi(() => json({ ...author, id: 21, name: "Jane Austen" }, 201));
    const user = userEvent.setup();
    renderForm();

    expect(screen.getByLabelText(/^Name/)).toHaveValue("");
    expect(screen.getByLabelText(/^Birth year/)).toHaveValue(null);
    expect(screen.getByLabelText(/^Biography/)).toHaveValue("");
    expect(screen.getByLabelText(/^Achievements/)).toBeInTheDocument();
    expect(screen.getByText("One achievement per line.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Name/), "  Jane Austen ");
    await user.type(screen.getByLabelText(/^Nationality/), "English");
    await user.type(screen.getByLabelText(/^Birth year/), "1775");
    await user.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/authors");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      name: "Jane Austen",
      nationality: "English",
      birthYear: 1775,
      deathYear: null,
      biography: null,
      achievements: null,
    });
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/staff/authors/21"));
  });

  it("edit mode: prefilled from oldData, Save label, PATCHes /api/authors/:id", async () => {
    const fetchMock = stubApi(() => json({ ...author, nationality: "British" }));
    const user = userEvent.setup();
    renderForm(author);

    expect(screen.getByLabelText(/^Name/)).toHaveValue("George Orwell");
    expect(screen.getByLabelText(/^Nationality/)).toHaveValue("English");
    expect(screen.getByLabelText(/^Birth year/)).toHaveValue(1903);
    expect(screen.getByLabelText(/^Death year/)).toHaveValue(1950);
    expect(screen.getByLabelText(/^Biography/)).toHaveValue("English novelist.");
    expect(screen.getByLabelText(/^Achievements/)).toHaveValue("Animal Farm (1945)\nNineteen Eighty-Four (1949)");
    expect(screen.queryByRole("button", { name: "Create" })).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^Nationality/));
    await user.type(screen.getByLabelText(/^Nationality/), "British");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/authors/7");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toMatchObject({ name: "George Orwell", nationality: "British", birthYear: 1903, deathYear: 1950 });
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/staff/authors/7"));
  });

  it("does not submit without a name or with a death year before the birth year", async () => {
    const fetchMock = stubApi(() => json(author, 201));
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByText("This field is required")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Name/), "X");
    await user.type(screen.getByLabelText(/^Birth year/), "1950");
    await user.type(screen.getByLabelText(/^Death year/), "1940");
    await user.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByText("The death year cannot be before the birth year")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Cancel goes back", async () => {
    stubApi(() => json(author));
    const user = userEvent.setup();
    renderForm(author);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(router.back).toHaveBeenCalled();
  });
});
