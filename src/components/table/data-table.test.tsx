import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialogHost } from "@/components/ui/confirm-dialog";
import { renderWithIntl } from "@/components/ui/test-utils";
import { DataTable, type DataTableColumn } from "./data-table";

interface Row {
  id: number;
  title: string;
}

const columns: DataTableColumn<Row>[] = [
  { key: "title", header: "Title", sortable: true },
  { key: "id", header: "ID", cell: (row) => `#${row.id}` },
];
const data: Row[] = [
  { id: 1, title: "Dune" },
  { id: 2, title: "Emma" },
];

describe("DataTable", () => {
  it("renders rows with default and custom cells", () => {
    renderWithIntl(<DataTable data={data} columns={columns} rowKey={(r) => r.id} caption="Books" />);
    expect(screen.getByRole("table", { name: "Books" })).toBeInTheDocument();
    expect(screen.getByText("Dune")).toBeInTheDocument();
    expect(screen.getByText("#2")).toBeInTheDocument();
  });

  it("makes plain-text cells their own bidi island so mixed-script data keeps its order", () => {
    renderWithIntl(<DataTable data={data} columns={columns} rowKey={(r) => r.id} />);
    expect(screen.getByText("Dune").closest("span")).toHaveAttribute("dir", "auto");
  });

  it("renders the empty state", () => {
    renderWithIntl(<DataTable data={[]} columns={columns} rowKey={(r) => r.id} />);
    expect(screen.getByText("Nothing to show yet")).toBeInTheDocument();
  });

  it("renders the error state with retry", async () => {
    const onRetry = vi.fn();
    renderWithIntl(
      <DataTable data={[]} columns={columns} rowKey={(r) => r.id} error={new Error("x")} onRetry={onRetry} />,
    );
    expect(screen.getByText("Could not load the list")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("calls onSortChange and exposes aria-sort", async () => {
    const onSortChange = vi.fn();
    renderWithIntl(
      <DataTable
        data={data}
        columns={columns}
        rowKey={(r) => r.id}
        sortBy="title"
        sortOrder="ASC"
        onSortChange={onSortChange}
      />,
    );
    expect(screen.getByRole("columnheader", { name: /title/i })).toHaveAttribute("aria-sort", "ascending");
    await userEvent.click(screen.getByRole("button", { name: /title/i }));
    expect(onSortChange).toHaveBeenCalledWith("title", "DESC");
  });

  it("runs a confirmed destructive row action only after confirmation", async () => {
    const onClick = vi.fn();
    renderWithIntl(
      <>
        <DataTable
          data={data}
          columns={columns}
          rowKey={(r) => r.id}
          rowActions={() => [{ label: "Delete", destructive: true, onClick }]}
        />
        <ConfirmDialogHost />
      </>,
    );
    await userEvent.click(screen.getAllByRole("button", { name: "Delete" })[0]!);
    const dialog = await screen.findByRole("alertdialog");
    expect(onClick).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Confirm" }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("renders a single action as one inline button without the Row actions menu", () => {
    renderWithIntl(
      <DataTable data={data} columns={columns} rowKey={(r) => r.id} rowActions={() => [{ label: "Edit", onClick: vi.fn() }]} />,
    );
    expect(screen.getAllByRole("button", { name: "Edit" })).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Row actions" })).not.toBeInTheDocument();
  });

  it("renders two actions as two inline buttons side by side", async () => {
    const onEdit = vi.fn();
    const onView = vi.fn();
    renderWithIntl(
      <DataTable
        data={[data[0]!]}
        columns={columns}
        rowKey={(r) => r.id}
        rowActions={() => [
          { label: "Edit", onClick: onEdit },
          { label: "View", onClick: onView },
        ]}
      />,
    );
    const row = screen.getByText("Dune").closest("tr") as HTMLElement;
    const edit = within(row).getByRole("button", { name: "Edit" });
    const view = within(row).getByRole("button", { name: "View" });
    expect(edit.parentElement).toBe(view.parentElement);
    expect(screen.queryByRole("button", { name: "Row actions" })).not.toBeInTheDocument();
    await userEvent.click(view);
    expect(onView).toHaveBeenCalledOnce();
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("renders inline actions as labelled buttons, with the icon when one is given", () => {
    renderWithIntl(
      <DataTable
        data={[data[0]!]}
        columns={columns}
        rowKey={(r) => r.id}
        rowActions={() => [
          { label: "Edit", icon: <svg data-testid="edit-icon" aria-hidden="true" />, onClick: vi.fn() },
          { label: "View", onClick: vi.fn() },
        ]}
      />,
    );
    const row = screen.getByText("Dune").closest("tr") as HTMLElement;
    const edit = within(row).getByRole("button", { name: "Edit" });
    expect(within(edit).getByTestId("edit-icon")).toBeInTheDocument();
    expect(edit).toHaveTextContent("Edit");
    const view = within(row).getByRole("button", { name: "View" });
    expect(view).toHaveTextContent("View");
  });

  it("collapses three or more actions into the Row actions menu", async () => {
    const onArchive = vi.fn();
    renderWithIntl(
      <DataTable
        data={[data[0]!]}
        columns={columns}
        rowKey={(r) => r.id}
        rowActions={() => [
          { label: "Edit", onClick: vi.fn() },
          { label: "View", onClick: vi.fn() },
          { label: "Archive", onClick: onArchive },
        ]}
      />,
    );
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "View" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Archive" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Row actions" }));
    expect(await screen.findAllByRole("menuitem")).toHaveLength(3);
    await userEvent.click(screen.getByRole("menuitem", { name: "Archive" }));
    expect(onArchive).toHaveBeenCalledOnce();
  });

  it("does not count hidden actions toward the inline limit", () => {
    renderWithIntl(
      <DataTable
        data={[data[0]!]}
        columns={columns}
        rowKey={(r) => r.id}
        rowActions={() => [
          { label: "Edit", onClick: vi.fn() },
          { label: "View", onClick: vi.fn() },
          { label: "Archive", hidden: true, onClick: vi.fn() },
        ]}
      />,
    );
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Archive" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Row actions" })).not.toBeInTheDocument();
  });

  it("calls onRowClick", async () => {
    const onRowClick = vi.fn();
    renderWithIntl(<DataTable data={data} columns={columns} rowKey={(r) => r.id} onRowClick={onRowClick} />);
    await userEvent.click(screen.getByText("Dune"));
    expect(onRowClick).toHaveBeenCalledWith(data[0]);
  });
});
