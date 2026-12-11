import type { ReactNode } from "react";

/** Full-page message (404, unexpected error): code, title, description and actions, centred. */
export function StatusPage({
  code,
  title,
  description,
  detail,
  actions,
}: {
  code?: string;
  title: string;
  description: string;
  detail?: string;
  actions: ReactNode;
}) {
  return (
    <main className="bg-background flex min-h-dvh flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      {code ? (
        <p dir="ltr" className="text-primary text-6xl font-semibold tabular-nums">
          {code}
        </p>
      ) : null}
      <h1 className="text-foreground text-2xl font-semibold">{title}</h1>
      <p className="text-muted-foreground max-w-md text-sm">{description}</p>
      {detail ? (
        <p className="text-muted-foreground text-xs tabular-nums">
          {detail}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">{actions}</div>
    </main>
  );
}
