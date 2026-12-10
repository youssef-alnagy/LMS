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
    await userEvent.click(screen.getAllByRole("button", { name: "Row actions" })[0]!);
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(onClick).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Confirm" }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("calls onRowClick", async () => {
    const onRowClick = vi.fn();
    renderWithIntl(<DataTable data={data} columns={columns} rowKey={(r) => r.id} onRowClick={onRowClick} />);
    await userEvent.click(screen.getByText("Dune"));
    expect(onRowClick).toHaveBeenCalledWith(data[0]);
  });
});
