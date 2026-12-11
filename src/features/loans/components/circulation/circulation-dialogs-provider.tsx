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

export interface CirculationDialogs {
  openIssue: () => void;
  openReturn: () => void;
}

const CirculationDialogsContext = createContext<CirculationDialogs | null>(null);

/** The circulation dialogs, for staff screens. Throws outside `CirculationDialogsProvider`. */
export function useCirculationDialogs(): CirculationDialogs {
  const context = useContext(CirculationDialogsContext);
  if (!context)
    throw new Error("useCirculationDialogs must be used inside CirculationDialogsProvider");
  return context;
}

/** Same as `useCirculationDialogs`, but `null` where there is no provider (member and public screens). */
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
 * `openIssue()` / `openReturn()` to the navigation and the dashboard quick actions.
 */
export function CirculationDialogsProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<CirculationAction | null>(null);
  const open = useCallback((action: CirculationAction) => setActive(action), []);
  const value = useMemo<CirculationDialogs>(
    () => ({ openIssue: () => open("issue"), openReturn: () => open("return") }),
    [open],
  );

  return (
    <CirculationDialogsContext.Provider value={value}>
      {children}
      <Suspense fallback={null}>
        <ActionParamOpener open={open} />
      </Suspense>
      <IssueDialog open={active === "issue"} onOpenChange={(next) => !next && setActive(null)} />
      <ReturnDialog open={active === "return"} onOpenChange={(next) => !next && setActive(null)} />
    </CirculationDialogsContext.Provider>
  );
}
