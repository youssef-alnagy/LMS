import { cn } from "@/lib/utils";

const ARABIC_INDIC = /[٠-٩]/g;
const EXTENDED_ARABIC_INDIC = /[۰-۹]/g;

/** Always Latin digits (D-23), even if a value was typed with Arabic-Indic digits. */
export function toLatinDigits(value: string): string {
  return value
    .replace(ARABIC_INDIC, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(EXTENDED_ARABIC_INDIC, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** Identifier (ISBN, member ID, loan number): Latin digits, left-to-right, tabular figures. */
export function IdText({
  value,
  prefix,
  className,
}: {
  value: string | number;
  prefix?: string;
  className?: string;
}) {
  return (
    <span dir="ltr" className={cn("inline-block font-mono text-[0.95em] tabular-nums", className)}>
      {prefix}
      {toLatinDigits(String(value))}
    </span>
  );
}
