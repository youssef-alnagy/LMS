import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDomPolyfills, renderWithIntl } from "@/components/forms/test-utils";
import { ConfirmDialogHost } from "@/components/ui/confirm-dialog";
import { Toaster } from "@/components/ui/toast";
import type { UserRole } from "@/enums";
import {
  apiError,
  callsTo,
  json,
  reservation,
  stubFetch,
  withQueryClient,
} from "@/features/loans/test-fixtures";
import type { BookDetails } from "../books.types";
import { BookDetailsView } from "./book-details-view";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh }),
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const book: BookDetails = {
  id: 42,
  title: "Dune",
  isbn: "9780306406157",
  authors: [{ id: 1, name: "Frank Herbert" }],
  category: { id: 1, name: "Fiction" },
  language: "en",
  publicationYear: 1965,
  availableCopies: 0,
  totalCopies: 2,
  isAvailable: false,
  archived: false,
  publisher: null,
  description: null,
  coverUrl: null,
  excerpt: null,
  queueLength: 1,
};

function renderView(overrides: Partial<BookDetails> = {}, viewerRole: UserRole | null = null) {
  return renderWithIntl(
    withQueryClient(
      <>
        <BookDetailsView book={{ ...book, ...overrides }} viewerRole={viewerRole} />
        <ConfirmDialogHost />
        <Toaster />
      </>,
    ),
  );
}

beforeEach(() => installDomPolyfills());
afterEach(() => vi.unstubAllGlobals());

describe("BookDetailsView reserve action", () => {
  it("lets a member reserve an unavailable book after confirming, and shows the queue position", async () => {
    const fetchMock = stubFetch((url, init) =>
      url.pathname === "/api/reservations" && init?.method === "POST"
        ? json(reservation({ queuePosition: 2 }), 201)
        : undefined,
    );
    const user = userEvent.setup();
    renderView({}, "MEMBER");

    await user.click(screen.getByRole("button", { name: "Reserve" }));
    expect(callsTo(fetchMock, "POST", "/api/reservations")).toHaveLength(0);
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Reserve" }),
    );

    expect(await screen.findAllByText(/queue position is 2/)).not.toHaveLength(0);
    const [post] = callsTo(fetchMock, "POST", "/api/reservations");
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ bookId: 42 });
    expect(refresh).toHaveBeenCalled();
  });

  it("shows the server refusal when the reservation is rejected", async () => {
    stubFetch((url, init) =>
      url.pathname === "/api/reservations" && init?.method === "POST"
        ? apiError(409, "ALREADY_RESERVED", "You already reserved this book.")
        : undefined,
    );
    const user = userEvent.setup();
    renderView({}, "MEMBER");
    await user.click(screen.getByRole("button", { name: "Reserve" }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Reserve" }),
    );
    expect(await screen.findByText("You already reserved this book.")).toBeInTheDocument();
  });

  it("sends visitors to sign in instead of reserving", () => {
    renderView({}, null);
    const link = screen.getByRole("link", { name: "Sign in to reserve" });
    expect(link).toHaveAttribute("href", "/login?next=%2Fbooks%2F42");
    expect(screen.queryByRole("button", { name: "Reserve" })).not.toBeInTheDocument();
  });

  it.each(["LIBRARIAN", "ADMIN"] as const)("shows %s staff no reserve action", (role) => {
    renderView({}, role);
    expect(screen.queryByRole("button", { name: "Reserve" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sign in to reserve" })).not.toBeInTheDocument();
  });

  it("does not offer Reserve while a copy is available, only a hint", () => {
    renderView({ isAvailable: true, availableCopies: 1 }, "MEMBER");
    expect(screen.queryByRole("button", { name: "Reserve" })).not.toBeInTheDocument();
    expect(
      screen.getByText("A copy is available. Borrow it at the library desk."),
    ).toBeInTheDocument();
  });

  it("does not offer Reserve for archived books", () => {
    renderView({ archived: true }, "MEMBER");
    expect(screen.queryByRole("button", { name: "Reserve" })).not.toBeInTheDocument();
  });
});

const related = (id: number, title: string) => ({
  ...book,
  id,
  title,
  authors: [{ id: 2, name: "Brian Herbert" }],
  isAvailable: true,
  availableCopies: 1,
});

describe("BookDetailsView page", () => {
  it("offers management actions to staff only", () => {
    renderView({ isAvailable: true, availableCopies: 2 }, "LIBRARIAN");
    expect(screen.getByRole("link", { name: "Edit book" })).toHaveAttribute("href", "/staff/books/42/edit");
    expect(screen.getByRole("button", { name: "Archive" })).toBeInTheDocument();
  });

  it.each([null, "MEMBER"] as const)("hides management actions from %s", (role) => {
    renderView({}, role);
    expect(screen.queryByRole("link", { name: "Edit book" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Archive" })).not.toBeInTheDocument();
  });

  it("confirms before archiving", async () => {
    const fetchMock = stubFetch(() => undefined);
    const user = userEvent.setup();
    renderView({}, "ADMIN");
    await user.click(screen.getByRole("button", { name: "Archive" }));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
    expect(callsTo(fetchMock, "POST", "/api/books/42/archive")).toHaveLength(0);
  });

  it("shows availability with the copy counts and the queue as text", () => {
    renderView({}, null);
    expect(screen.getByText("All copies are on loan")).toBeInTheDocument();
    expect(screen.getByText("0 of 2 copies available")).toBeInTheDocument();
    expect(screen.getByText("1 member is waiting in the reservation queue")).toBeInTheDocument();
  });

  it("shows only the metadata that exists", () => {
    renderView({ publisher: null, publicationYear: null }, null);
    expect(screen.queryByText("Publisher")).not.toBeInTheDocument();
    expect(screen.queryByText("Publication year")).not.toBeInTheDocument();
    expect(screen.getByText("9780306406157")).toBeInTheDocument();
  });

  it("collapses a long description behind Read more / Show less", async () => {
    const user = userEvent.setup();
    const long = "A long story. ".repeat(60);
    renderView({ description: long, excerpt: "A long story." }, null);
    const toggle = screen.getByRole("button", { name: "Read more" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(screen.getByRole("button", { name: "Show less" })).toHaveAttribute("aria-expanded", "true");
  });

  it("renders related books that link to their details pages, with an empty state", async () => {
    stubFetch((url) =>
      url.pathname === "/api/books/42/related"
        ? json({ byAuthors: [], sameCategory: [related(43, "Dune Messiah")] })
        : undefined,
    );
    renderView({}, null);
    const link = await screen.findByRole("link", { name: "Dune Messiah" });
    expect(link).toHaveAttribute("href", "/books/43");
    expect(screen.getByText("No other books by this author in the catalogue yet.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "More in Fiction" })).toBeInTheDocument();
  });
});
