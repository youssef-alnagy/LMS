"use client";

import { useSearchParams } from "next/navigation";
import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { IssueDialog } from "./issue-dialog";
import { ReturnDialog } from "./return-dialog";

export type CirculationAction = "issue" | "return";

/**
 * `memberId` presets the member ("member context", opened from the member page): the dialog then
 * shows that member read-only instead of the member picker. Omit it for the dashboard context.
 */
export interface CirculationOpenOptions {
  memberId?: number;
}

export interface CirculationDialogs {
  openIssue: (options?: CirculationOpenOptions) => void;
  openReturn: (options?: CirculationOpenOptions) => void;
}

interface ActiveDialog {
  action: CirculationAction;
  memberId?: number;
}

/** Ignores anything that is not a positive integer id (e.g. a click event passed as `options`). */
function presetMemberId(options: unknown): number | undefined {
  const id = (options as CirculationOpenOptions | undefined)?.memberId;
  return typeof id === "number" && Number.isInteger(id) && id > 0 ? id : undefined;
}

const CirculationDialogsContext = createContext<CirculationDialogs | null>(null);

/** The circulation dialogs, for staff screens that always have the provider (dashboard). Throws outside it. */
export function useCirculationDialogs(): CirculationDialogs {
  const context = useContext(CirculationDialogsContext);
  if (!context)
    throw new Error("useCirculationDialogs must be used inside CirculationDialogsProvider");
  return context;
}

/** Same as `useCirculationDialogs`, but `null` where there is no provider (member and public screens); callers render no action then. */
export function useOptionalCirculationDialogs(): CirculationDialogs | null {
  return useContext(CirculationDialogsContext);
}

function isAction(value: string | null): value is CirculationAction {
  return value === "issue" || value === "return";
}

/**
 * Old deep links (`/staff/issue`, `/staff/return`) redirect to `/staff?action=issue|return`: open the
 * matching dialog once, then drop the parameter so a refresh does not reopen it.
 */
function ActionParamOpener({ open }: { open: (action: CirculationAction) => void }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const action = params.get("action");

  useEffect(() => {
    if (!isAction(action)) return;
    open(action);
    const rest = new URLSearchParams(params.toString());
    rest.delete("action");
    const query = rest.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  }, [action, open, params, pathname, router]);

  return null;
}

/**
 * Mounted in the staff/admin shell: holds which circulation dialog is open and exposes
 * `openIssue()` / `openReturn()`. Two contexts share each dialog: the dashboard (no argument: pick
 * the member in the dialog) and the member page (`{ memberId }`: member preset, no picker).
 */
export function CirculationDialogsProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ActiveDialog | null>(null);
  const open = useCallback((action: CirculationAction, options?: unknown) => {
    const memberId = presetMemberId(options);
    // Keep the same object when nothing changes so repeated opens never cause a re-render loop.
    setActive((current) =>
      current?.action === action && current.memberId === memberId ? current : { action, memberId },
    );
  }, []);
  const value = useMemo<CirculationDialogs>(
    () => ({
      openIssue: (options) => open("issue", options),
      openReturn: (options) => open("return", options),
    }),
    [open],
  );

  return (
    <CirculationDialogsContext.Provider value={value}>
      {children}
      <Suspense fallback={null}>
        <ActionParamOpener open={open} />
      </Suspense>
      <IssueDialog
        open={active?.action === "issue"}
        memberId={active?.memberId}
        onOpenChange={(next) => !next && setActive(null)}
      />
      <ReturnDialog
        open={active?.action === "return"}
        memberId={active?.memberId}
        onOpenChange={(next) => !next && setActive(null)}
      />
    </CirculationDialogsContext.Provider>
  );
}
