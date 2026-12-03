/**
 * The "editing lock": only one browser tab at a time may change the
 * assessment. It uses the browser's built-in Web Locks feature, which
 * works across all tabs and windows of this website on this computer.
 *
 * - The tab that holds the lock can edit and save.
 * - Other tabs wait, read-only. When the editing tab is closed (or
 *   crashes), the browser gives the lock to one waiting tab, which reads
 *   the latest saved version before allowing edits.
 * - The editing tab saves synchronously when it is hidden or closed.
 *   The browser does not guarantee that a closing tab finishes that
 *   save, so the very latest typing can occasionally be lost.
 * - If the browser has no Web Locks, or the lock request fails, the
 *   app is view-only ("unsupported"): it cannot edit safely.
 */
export type LockState = "editing" | "waiting" | "unsupported";

export interface EditLock {
  /** Starts asking for the lock. Returns a function that gives it up. */
  acquire(onChange: (state: LockState) => void): () => void;
}

const LOCK_NAME = "mwm.assessment.editor";

export function browserEditLock(): EditLock {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  if (!locks || typeof locks.request !== "function") {
    return {
      acquire(onChange) {
        onChange("unsupported");
        return () => {};
      },
    };
  }
  return {
    acquire(onChange) {
      let cancelled = false;
      let release: (() => void) | null = null;
      const abort = new AbortController();
      const fail = () => {
        if (!cancelled) onChange("unsupported");
      };
      // Hold the lock until release() is called or the page goes away.
      const hold = () =>
        new Promise<void>((resolve) => {
          release = resolve;
        });
      const granted = () => {
        if (cancelled) return;
        onChange("editing");
        return hold();
      };
      try {
        locks
          .request(LOCK_NAME, { ifAvailable: true }, (lock) => {
            if (cancelled) return;
            if (lock) return granted();
            onChange("waiting");
            locks.request(LOCK_NAME, { signal: abort.signal }, granted).catch((e: unknown) => {
              if ((e as { name?: string } | null)?.name !== "AbortError") fail();
            });
          })
          .catch(fail);
      } catch {
        fail();
      }
      return () => {
        cancelled = true;
        abort.abort();
        (release as (() => void) | null)?.();
      };
    },
  };
}
