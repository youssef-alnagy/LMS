"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const SIZES = { sm: "size-4", md: "size-5", lg: "size-8" } as const;

export interface SpinnerProps {
  size?: keyof typeof SIZES;
  className?: string;
  /** Screen-reader text. Defaults to the translated "Loading…". */
  label?: string;
}

export function Spinner({ size = "md", className, label }: SpinnerProps) {
  const t = useTranslations("common");
  return (
    <span role="status" className="inline-flex items-center">
      <Loader2 aria-hidden="true" className={cn("animate-spin", SIZES[size], className)} />
      <span className="sr-only">{label ?? t("loading")}</span>
    </span>
  );
}
