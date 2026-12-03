"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { browserEditLock } from "@/lib/editLock";
import { getBrowserStorage, STORAGE_KEY } from "@/lib/storage";
import { AssessmentStore, type Snapshot } from "@/lib/store";

/** What the server shows before the browser has read the saved work. */
const SERVER_SNAPSHOT: Snapshot = {
  status: "loading",
  record: null,
  save: { kind: "idle" },
  access: "checking",
  writable: true,
  changeCount: 0,
};

const StoreContext = createContext<AssessmentStore | null>(null);

/**
 * Keeps one assessment open for the whole app, so moving between pages
 * never loses typing. Saved work is read only in the browser, after the
 * page has opened. This tab asks for the editing lock; if another tab
 * has it, this tab is read-only until that tab closes. Browsers without
 * the lock are view-only.
 * Unsaved changes are saved straight away when the page changes, the
 * tab is hidden or the tab is closed.
 */
export function AssessmentProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(() => new AssessmentStore(getBrowserStorage));
  const pathname = usePathname();

  useEffect(() => {
    store.load();
    const giveUpLock = browserEditLock().acquire((state) => store.setAccess(state));

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) store.externalChange();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") store.flush();
    };
    const onPageHide = () => store.flush();
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      store.flush();
      // Still unsaved (saving failed, or changed in another tab): ask the
      // browser to show its standard "Leave this page?" warning.
      if (store.hasUnsavedChanges()) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      // Save, then stop editing at once, and only then give up the lock,
      // so this tab can never save after another tab has taken over.
      store.flush();
      store.revokeEditing();
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      giveUpLock();
    };
  }, [store]);

  // Moving to another page: save anything still waiting.
  useEffect(() => {
    store.flush();
  }, [pathname, store]);

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useAssessment() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useAssessment must be used inside AssessmentProvider");
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot, () => SERVER_SNAPSHOT);
  const canEdit = snap.access === "editing";
  return { store, snap, canEdit };
}

/** "3 Dec 2026, 09:00" in the user's own time zone. */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
