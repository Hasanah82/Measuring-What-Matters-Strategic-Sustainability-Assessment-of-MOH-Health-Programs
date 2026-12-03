import { AssessmentSchema, createEmptyAssessment, type Assessment } from "./assessment";
import {
  readSaved,
  removeSaved,
  writeSaved,
  type StorageLike,
  type WriteResult,
} from "./storage";

/**
 * Holds the assessment while the app is open and saves it automatically.
 *
 * Safeguards:
 * - Nothing is written while loading, and an empty record is never
 *   saved over existing work. Only "Start new" (after the user confirms)
 *   creates a new record.
 * - Damaged, unreadable or newer-version records are reported and left
 *   exactly as they are. Only an explicit, confirmed Reset or Start new
 *   replaces them.
 * - "Saved" is shown only after the browser has accepted the write.
 *   A failed save is reported and kept for another try.
 * - Before every save, the stored revision is compared with ours. If
 *   another tab has saved in the meantime, saving stops (status
 *   "conflict") so neither tab overwrites the other.
 */

export type Status =
  | "loading"
  | "unavailable" // browser storage blocked or missing
  | "empty" // nothing saved yet
  | "ready"
  | "damaged" // saved data cannot be read
  | "unsupported" // saved by a different (newer) version of the app
  | "conflict"; // changed in another tab

export type SaveState =
  | { kind: "idle" }
  | { kind: "pending" }
  | { kind: "saved"; at: string }
  | { kind: "error"; reason: "full" | "unavailable" | "invalid" };

export interface Snapshot {
  status: Status;
  record: Assessment | null;
  save: SaveState;
  unsupportedVersion?: number;
}

export const AUTOSAVE_DELAY_MS = 400;

export class AssessmentStore {
  private snap: Snapshot = { status: "loading", record: null, save: { kind: "idle" } };
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;
  private storage: StorageLike | null = null;
  private readonly now: () => Date;
  private readonly delayMs: number;

  constructor(
    private readonly getStorage: () => StorageLike | null,
    options: { now?: () => Date; delayMs?: number } = {},
  ) {
    this.now = options.now ?? (() => new Date());
    this.delayMs = options.delayMs ?? AUTOSAVE_DELAY_MS;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): Snapshot => this.snap;

  /** True if there are changes not yet saved. */
  hasUnsavedChanges(): boolean {
    return this.dirty;
  }

  private set(patch: Partial<Snapshot>) {
    this.snap = { ...this.snap, ...patch };
    for (const l of this.listeners) l();
  }

  /** Reads what is saved. Writes nothing. Runs once, in the browser. */
  load(): void {
    if (this.snap.status !== "loading") return;
    this.storage = this.getStorage();
    this.applyStored();
  }

  private applyStored() {
    if (!this.storage) {
      this.set({ status: "unavailable", record: null });
      return;
    }
    const r = readSaved(this.storage);
    switch (r.kind) {
      case "ok":
        this.set({
          status: "ready",
          record: r.record,
          save: r.record.lastSavedAt ? { kind: "saved", at: r.record.lastSavedAt } : { kind: "idle" },
        });
        return;
      case "empty":
        this.set({ status: "empty", record: null, save: { kind: "idle" } });
        return;
      case "damaged":
        this.set({ status: "damaged", record: null, save: { kind: "idle" } });
        return;
      case "unsupported":
        this.set({ status: "unsupported", record: null, save: { kind: "idle" }, unsupportedVersion: r.version });
        return;
      case "unavailable":
        this.set({ status: "unavailable", record: null, save: { kind: "idle" } });
    }
  }

  /** Changes the open assessment, then saves it shortly afterwards. */
  update(change: (draft: Assessment) => void): void {
    if (this.snap.status !== "ready" || !this.snap.record) return;
    const next = structuredClone(this.snap.record);
    change(next);
    this.dirty = true;
    this.set({ record: next, save: { kind: "pending" } });
    this.clearTimer();
    this.timer = setTimeout(() => this.flush(), this.delayMs);
  }

  /** Saves any unsaved changes now (page hidden, tab closing, navigation). */
  flush(): void {
    this.clearTimer();
    const record = this.snap.record;
    if (!this.dirty || this.snap.status !== "ready" || !record || !this.storage) return;

    // Has another tab saved (or reset) since we last loaded or saved?
    const stored = readSaved(this.storage);
    if (stored.kind === "unavailable") {
      this.set({ save: { kind: "error", reason: "unavailable" } });
      return;
    }
    if (stored.kind !== "ok" || stored.record.revision !== record.revision) {
      this.set({ status: "conflict" });
      return;
    }

    const toSave: Assessment = {
      ...record,
      revision: record.revision + 1,
      lastSavedAt: this.now().toISOString(),
    };
    if (!AssessmentSchema.safeParse(toSave).success) {
      this.set({ save: { kind: "error", reason: "invalid" } });
      return;
    }
    const result = writeSaved(this.storage, toSave);
    if (result.ok) {
      this.dirty = false;
      // update() runs synchronously, so the record just saved is the latest.
      this.set({ record: toSave, save: { kind: "saved", at: toSave.lastSavedAt! } });
    } else {
      this.set({ save: { kind: "error", reason: result.reason } });
    }
  }

  /**
   * Starts a new, empty assessment and saves it straight away.
   * The screen must ask the user to confirm first if work already exists.
   */
  startNew(): WriteResult {
    if (!this.storage) return { ok: false, reason: "unavailable" };
    if (!["empty", "ready", "damaged", "unsupported"].includes(this.snap.status)) {
      return { ok: false, reason: "unavailable" };
    }
    this.clearTimer();
    const now = this.now();
    const record = { ...createEmptyAssessment(now), revision: 1, lastSavedAt: now.toISOString() };
    const result = writeSaved(this.storage, record);
    if (result.ok) {
      this.dirty = false;
      this.set({ status: "ready", record, save: { kind: "saved", at: record.lastSavedAt } });
    } else {
      this.set({ save: { kind: "error", reason: result.reason } });
    }
    return result;
  }

  /** Deletes the saved assessment. The screen must ask the user first. */
  reset(): boolean {
    if (!this.storage) return false;
    this.clearTimer();
    if (!removeSaved(this.storage)) return false;
    this.dirty = false;
    this.set({ status: "empty", record: null, save: { kind: "idle" }, unsupportedVersion: undefined });
    return true;
  }

  /** Another tab changed the saved assessment (the browser's "storage" event). */
  externalChange(): void {
    if (!this.storage) return;
    if (this.snap.status === "ready") {
      const stored = readSaved(this.storage);
      const same = stored.kind === "ok" && stored.record.revision === this.snap.record?.revision;
      if (!same) {
        this.clearTimer();
        this.set({ status: "conflict" });
      }
      return;
    }
    if (this.snap.status === "conflict" || this.snap.status === "loading") return;
    // Nothing open here (empty, damaged, unsupported): just show the latest.
    this.applyStored();
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
