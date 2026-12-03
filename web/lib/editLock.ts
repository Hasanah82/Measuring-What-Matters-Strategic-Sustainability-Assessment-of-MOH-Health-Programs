/**
 * The "editing lock": only one browser tab at a time may change the
 * assessment. It uses the browser's built-in Web Locks feature, which
 * works across all tabs and windows of this website on this computer.
 *
 * - The tab that holds the lock can edit and save.
 * - Other tabs wait, read-only. The browser gives the lock to a waiting
 *   tab automatically when the editing tab is closed (or crashes), and
 *   only after the closing tab has finished running.
 * - If the browser has no Web Locks, every tab can edit ("unprotected")
 *   and only the saved-version check protects against overwrites.
 */
export type LockState = "editing" | "waiting" | "unprotected";

export interface EditLock {
  /** Starts asking for the lock. Returns a function that gives it up. */
  acquire(onChange: (state: LockState) => void): () => void;
}

const LOCK_NAME = "mwm.assessment.editor";

export function browserEditLock(): EditLock {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  if (!locks) {
    return {
      acquire(onChange) {
        onChange("unprotected");
        return () => {};
      },
    };
  }
  return {
    acquire(onChange) {
      let cancelled = false;
      let release: (() => void) | null = null;
      const abort = new AbortController();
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
      locks
        .request(LOCK_NAME, { ifAvailable: true }, (lock) => {
          if (cancelled) return;
          if (lock) return granted();
          onChange("waiting");
          locks.request(LOCK_NAME, { signal: abort.signal }, granted).catch(() => {});
        })
        .catch(() => {
          if (!cancelled) onChange("unprotected");
        });
      return () => {
        cancelled = true;
        abort.abort();
        (release as (() => void) | null)?.();
      };
    },
  };
}
