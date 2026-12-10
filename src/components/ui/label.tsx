"use client";

import { useTranslations } from "next-intl";
import { forwardRef, type LabelHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
}

export const Label = forwardRef<HTMLLabelElement, LabelProps>(function Label(
  { className, required, children, ...props },
  ref,
) {
  const t = useTranslations("form");
  return (
    <label ref={ref} className={cn("text-sm font-medium leading-none text-foreground", className)} {...props}>
      {children}
      {required ? (
        <>
          <span aria-hidden="true" className="ms-0.5 text-danger">
            *
          </span>
          <span className="sr-only"> ({t("requiredMark")})</span>
        </>
      ) : null}
    </label>
  );
});
