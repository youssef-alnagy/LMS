"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Focuses the first `[data-autofocus]` element, or else the first input, when it mounts. Desk steps
 * remount per step, so the cursor is always where the scanner or keyboard needs it (NFR-08).
 */
export function AutoFocus({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const target =
      root.querySelector<HTMLElement>("[data-autofocus]") ??
      root.querySelector<HTMLElement>(
        "input:not([disabled]), textarea:not([disabled]), select:not([disabled])",
      );
    target?.focus();
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
