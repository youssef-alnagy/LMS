"use client";

import { useTranslations } from "next-intl";

/** "1903 – 1950", "Born 1952" or "Died 1950"; null when neither year is known. Years stay in Latin digits. */
export function useLifeSpan(): (birthYear: number | null, deathYear: number | null) => string | null {
  const t = useTranslations("authors.lifeSpan");
  return (birthYear, deathYear) => {
    if (birthYear && deathYear) return t("range", { birth: String(birthYear), death: String(deathYear) });
    if (birthYear) return t("born", { year: String(birthYear) });
    if (deathYear) return t("died", { year: String(deathYear) });
    return null;
  };
}

/**
 * "American · 1903 – 1950": nationality and life span, each only when known (null when neither).
 * The nationality is stored data (any language), so it is isolated and the line keeps the UI direction.
 */
export function AuthorMeta({
  nationality,
  birthYear,
  deathYear,
}: {
  nationality: string | null;
  birthYear: number | null;
  deathYear: number | null;
}) {
  const lifeSpan = useLifeSpan()(birthYear, deathYear);
  if (!nationality && !lifeSpan) return null;
  return (
    <>
      {nationality ? <bdi>{nationality}</bdi> : null}
      {nationality && lifeSpan ? " · " : null}
      {lifeSpan ? <span className="whitespace-nowrap">{lifeSpan}</span> : null}
    </>
  );
}
