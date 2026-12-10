/** Shared control styles for every form field (semantic tokens, logical utilities only). */
export const CONTROL_CLASS =
  "block h-10 w-full rounded-md border border-input bg-surface px-3 text-sm text-foreground transition-colors " +
  "placeholder:text-subtle-foreground focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 " +
  "disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted-foreground " +
  "aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/30";

/** Small square boxes used by the checkbox and radio inputs. */
export const TOGGLE_BOX_CLASS =
  "peer size-4 shrink-0 cursor-pointer appearance-none border border-input bg-surface transition-colors " +
  "checked:border-primary checked:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 " +
  "disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger";
