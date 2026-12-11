"use client";

import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** Opens the browser print dialog (C-11: "Save as PDF" is a print destination). Hidden when printing. */
export function PrintButton() {
  const t = useTranslations("reports.print");
  return (
    <Button
      leftIcon={<Printer aria-hidden="true" className="size-4" />}
      onClick={() => window.print()}
      className="print:hidden"
    >
      {t("button")}
    </Button>
  );
}
