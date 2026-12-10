import type { ReactNode } from "react";

// The <html> element is rendered by app/[locale]/layout.tsx (it needs the locale for lang/dir).
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
