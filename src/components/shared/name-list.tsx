"use client";

import { useLocale } from "next-intl";
import { Fragment, useMemo } from "react";

/** Arabic attaches the conjunction ("و") to the next word; next to a Latin name it needs a space. */
function separator(literal: string): string {
  return literal.endsWith("و") ? `${literal} ` : literal;
}

/**
 * A list of user-entered values (author names, category names…) joined with the locale's own
 * conjunction. Each value is its own bidi island (`dir="auto"`), so "Andrew Hunt" and "David Thomas"
 * keep their order and punctuation inside an Arabic sentence, and Arabic names inside an English one.
 */
export function NameList({
  names,
  empty,
  type = "conjunction",
}: {
  names: readonly string[];
  /** Shown when the list is empty. */
  empty?: string;
  type?: "conjunction" | "unit";
}) {
  const locale = useLocale();
  const parts = useMemo(() => {
    const formatter = new Intl.ListFormat(locale, {
      type,
      style: type === "unit" ? "short" : "long",
    });
    // Safari's Arabic list formatter wraps every element in bidi isolates (U+2066…U+2069) that Node
    // does not add; each name already gets its own `dir="auto"` span, so they are dropped to keep
    // server and browser output identical (hydration).
    return formatter
      .formatToParts(names)
      .map((part) => ({ ...part, value: part.value.replace(/[\u2066-\u2069]/g, "") }));
  }, [locale, names, type]);

  if (names.length === 0) return <>{empty ?? ""}</>;
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {part.type === "element" ? <span dir="auto">{part.value}</span> : separator(part.value)}
        </Fragment>
      ))}
    </>
  );
}

/** A single user-entered value (title, name, description) shown inside translated UI. */
export function UserText({ children, className }: { children: string; className?: string }) {
  return (
    <span dir="auto" className={className}>
      {children}
    </span>
  );
}
