import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/components/ui/test-utils";
import { allMessages } from "@/i18n/messages";

const en = allMessages("en");
import { DateText, DateTimeText } from "./date-text";

describe("DateText", () => {
  it("renders a calendar date without a day shift (en)", () => {
    renderWithIntl(<DateText value="2026-03-01" />);
    expect(screen.getByText("Mar 1, 2026")).toBeInTheDocument();
  });

  it("renders the same calendar day in ar", () => {
    const { container } = renderWithIntl(<DateText value="2026-03-01" />, { locale: "ar" });
    // Arabic-Indic or Latin digits depending on ICU data; the day number must still be 1.
    expect(container.textContent).toMatch(/[1١]/);
    expect(container.textContent).not.toMatch(/[2٢]٨|[3٣]٠/);
    expect(container.querySelector("time")?.getAttribute("datetime")).toBe("2026-03-01");
  });

  it("shows the not-set dash for null, empty and invalid values", () => {
    renderWithIntl(
      <>
        <DateText value={null} />
        <DateText value="" />
        <DateText value="nope" />
      </>,
    );
    expect(screen.getAllByText("—")).toHaveLength(3);
  });
});

describe("DateTimeText", () => {
  it("formats an instant in the configured library timezone", () => {
    render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="Africa/Cairo">
        <DateTimeText value="2026-01-10T22:30:00.000Z" />
      </NextIntlClientProvider>,
    );
    // Cairo is UTC+2 in January, so 22:30Z is already the next day.
    expect(screen.getByText(/Jan 11, 2026/)).toBeInTheDocument();
  });

  it("shows the not-set dash for null", () => {
    renderWithIntl(<DateTimeText value={null} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
