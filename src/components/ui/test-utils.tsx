import { cleanup, render, type RenderResult } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";
import { afterEach } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

// Vitest globals are off, so Testing Library cannot auto-register cleanup.
afterEach(cleanup);

/** Renders `ui` inside a next-intl provider with the real LMS messages. */
export function renderWithIntl(ui: ReactElement, { locale = "en" }: { locale?: "en" | "ar" } = {}): RenderResult {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === "ar" ? ar : en}>
      {ui}
    </NextIntlClientProvider>,
  );
}
