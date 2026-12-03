"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { getBrowserStorage, STORAGE_KEY } from "@/lib/storage";
import { AssessmentStore, type Snapshot } from "@/lib/store";

/** What the server shows before the browser has read the saved work. */
const SERVER_SNAPSHOT: Snapshot = { status: "loading", record: null, save: { kind: "idle" } };

const StoreContext = createContext<AssessmentStore | null>(null);

/**
 * Keeps one assessment open for the whole app, so moving between pages
 * never loses typing. Saved work is read only in the browser, after the
 * page has opened. Unsaved changes are saved straight away when the page
 * changes, the tab is hidden or the tab is closed.
 */
export function AssessmentProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(() => new AssessmentStore(getBrowserStorage));
  const pathname = usePathname();

  useEffect(() => {
    store.load();
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) store.externalChange();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") store.flush();
    };
    const onLeave = () => store.flush();
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onLeave);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onLeave);
      window.removeEventListener("beforeunload", onLeave);
      store.flush();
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
  return { store, snap };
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
