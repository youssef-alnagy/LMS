import { notFound } from "next/navigation";

/** Unknown URLs under a locale render the translated `[locale]/not-found.tsx`. */
export default function UnknownPage() {
  notFound();
}
