import { AssessmentSchema, createEmptyAssessment, newId, type Assessment, type Indicator } from "./assessment";
import type { LockState } from "./editLock";
import { parseSaved, readRaw, removeSaved, writeSaved, isWritable, type StorageLike } from "./storage";
import { createDemoAssessment } from "./demo";
import { listUnsavedChanges, type UnsavedItem } from "./unsaved";

/**
 * Holds the assessment while the app is open and saves it automatically.
 *
 * Safeguards:
 * - Only the tab holding the editing lock (see editLock.ts) can change
 *   anything: auto-save, Start new and Reset. Other tabs are read-only
 *   and simply show the latest saved version. Browsers without the lock
 *   are view-only.
 * - As a second layer, every save, Start new and Reset first checks that
 *   the stored text is exactly the version this tab last read or wrote
 *   (each save has a unique saveId, each assessment a unique
 *   assessmentId). If not, nothing is written ("conflict").
 * - Saving is synchronous, so the last save when a tab is hidden or
 *   closed is attempted at once, while the tab still holds its lock.
 *   (The browser does not guarantee a closing tab finishes it.)
 * - If a Start new or Reset finds the saved data changed while this tab
 *   has unsaved changes, nothing is discarded: the tab goes to
 *   "conflict" and keeps the changes on screen for review and copying.
 * - Nothing is written while loading, and an empty record never
 *   replaces saved work. Damaged or unreadable records are left as they
 *   are until the user confirms Start new or Reset.
 * - "Saved" is shown only after the browser accepted the write.
 */

export type Status =
  | "loading"
  | "unavailable" // browser storage cannot be read
  | "empty" // nothing saved yet
  | "ready"
  | "damaged" // saved data cannot be read
  | "unsupported" // saved in a format this version cannot open
  | "conflict"; // changed elsewhere; this tab stopped saving

export type Access = "checking" | LockState;

export type SaveState =
  | { kind: "idle" }
  | { kind: "pending" }
  | { kind: "saved"; at: string }
  | { kind: "error"; reason: "full" | "unavailable" | "invalid" };

export interface Snapshot {
  status: Status;
  record: Assessment | null;
  save: SaveState;
  /** Whether this tab may change the assessment. */
  access: Access;
  /** False if the browser will not accept writes (for example storage full). */
  writable: boolean;
  /** Goes up whenever another tab changes the saved data (closes stale confirmations). */
  changeCount: number;
  unsupportedVersion?: number;
}

export type ActionResult =
  | { ok: true }
  | { ok: false; reason: "changed" | "full" | "unavailable" | "not-allowed" | "unsaved" };

export const AUTOSAVE_DELAY_MS = 400;

export class AssessmentStore {
  private snap: Snapshot = {
    status: "loading",
    record: null,
    save: { kind: "idle" },
    access: "checking",
    writable: true,
    changeCount: 0,
  };
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;
  private storage: StorageLike | null = null;
  /** The exact stored text this tab last read or wrote. */
  private lastRaw: string | null = null;
  /** The record as last saved (to list unsaved changes). */
  private lastSaved: Assessment | null = null;
  private readonly now: () => Date;
  private readonly makeId: () => string;
  private readonly delayMs: number;

  constructor(
    private readonly getStorage: () => StorageLike | null,
    options: { now?: () => Date; makeId?: () => string; delayMs?: number } = {},
  ) {
    this.now = options.now ?? (() => new Date());
    this.makeId = options.makeId ?? newId;
    this.delayMs = options.delayMs ?? AUTOSAVE_DELAY_MS;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): Snapshot => this.snap;

  hasUnsavedChanges(): boolean {
    return this.dirty;
  }

  /** The fields typed here that are not saved yet. */
  unsavedChanges(): UnsavedItem[] {
    return this.dirty ? listUnsavedChanges(this.lastSaved, this.snap.record) : [];
  }

  /** Identifies exactly what this tab is showing, for confirmations. */
  currentToken(): string | null {
    return this.lastRaw;
  }

  private get canEdit(): boolean {
    return this.snap.access === "editing";
  }

  private set(patch: Partial<Snapshot>) {
    this.snap = { ...this.snap, ...patch };
    for (const l of this.listeners) l();
  }

  /** Reads what is saved. Writes nothing (except a tiny writability probe key). */
  load(): void {
    if (this.snap.status !== "loading") return;
    this.storage = this.getStorage();
    this.applyStored({ writable: this.storage ? isWritable(this.storage) : false });
  }

  /**
   * Stops this tab editing at once (synchronously), before its lock is
   * given up, so it cannot save after another tab may have taken over.
   */
  revokeEditing(): void {
    this.clearTimer();
    if (this.snap.access === "editing") this.set({ access: "checking" });
  }

  /** Called when the editing lock state changes. */
  setAccess(access: LockState): void {
    const wasEditing = this.canEdit;
    this.set({ access });
    // On becoming the editing tab, start from the latest saved version.
    if (!wasEditing && this.canEdit && this.snap.status !== "loading") this.applyStored();
  }

  private applyStored(extra: Partial<Snapshot> = {}) {
    this.clearTimer();
    this.dirty = false;
    if (!this.storage) {
      this.lastRaw = null;
      this.lastSaved = null;
      this.set({ status: "unavailable", record: null, save: { kind: "idle" }, ...extra });
      return;
    }
    const raw = readRaw(this.storage);
    if (raw === undefined) {
      this.set({ status: "unavailable", record: null, save: { kind: "idle" }, ...extra });
      return;
    }
    this.lastRaw = raw;
    const r = parseSaved(raw);
    this.lastSaved = r.kind === "ok" ? r.record : null;
    switch (r.kind) {
      case "ok":
        this.set({
          status: "ready",
          record: r.record,
          save: r.record.lastSavedAt ? { kind: "saved", at: r.record.lastSavedAt } : { kind: "idle" },
          unsupportedVersion: undefined,
          ...extra,
        });
        return;
      case "unsupported":
        this.set({ status: "unsupported", record: null, save: { kind: "idle" }, unsupportedVersion: r.version, ...extra });
        return;
      default:
        this.set({ status: r.kind, record: null, save: { kind: "idle" }, unsupportedVersion: undefined, ...extra });
    }
  }

  /** Changes the open assessment, then saves it shortly afterwards. */
  update(change: (draft: Assessment) => void): void {
    if (this.snap.status !== "ready" || !this.snap.record || !this.canEdit) return;
    const next = structuredClone(this.snap.record);
    change(next);
    this.dirty = true;
    this.set({ record: next, save: { kind: "pending" } });
    this.clearTimer();
    this.timer = setTimeout(() => this.flush(), this.delayMs);
  }

  /**
   * Saves any unsaved changes now. Runs synchronously, so it can be used
   * when the page changes, the tab is hidden or the tab is closing.
   */
  flush(): void {
    this.clearTimer();
    const record = this.snap.record;
    if (!this.dirty || this.snap.status !== "ready" || !record || !this.storage || !this.canEdit) return;

    const stored = readRaw(this.storage);
    if (stored === undefined) {
      this.set({ save: { kind: "error", reason: "unavailable" } });
      return;
    }
    if (stored !== this.lastRaw) {
      // Someone else saved, replaced or deleted it since we last looked.
      this.set({ status: "conflict" });
      return;
    }
    const toSave: Assessment = { ...record, saveId: this.makeId(), lastSavedAt: this.now().toISOString() };
    if (!AssessmentSchema.safeParse(toSave).success) {
      this.set({ save: { kind: "error", reason: "invalid" } });
      return;
    }
    const result = writeSaved(this.storage, toSave);
    if (result.ok) {
      this.dirty = false;
      this.lastRaw = result.raw;
      this.lastSaved = toSave;
      this.set({ record: toSave, save: { kind: "saved", at: toSave.lastSavedAt! }, writable: true });
    } else {
      this.set({ save: { kind: "error", reason: result.reason } });
    }
  }

  /**
   * Replaces whatever is saved with a new, empty assessment.
   * `token` is currentToken() from when the user was asked to confirm:
   * if the saved data has changed since then, nothing is replaced.
   */
  startNew(token: string | null): ActionResult {
    const now = this.now();
    return this.replaceWith({ ...createEmptyAssessment(now, this.makeId), lastSavedAt: now.toISOString() }, token);
  }

  /**
   * Replaces whatever is saved with the fictional PeKa Sihat demo, with the
   * same safeguards as startNew (exact version confirmed, unsaved typing kept).
   */
  loadDemo(token: string | null): ActionResult {
    const now = this.now();
    return this.replaceWith({ ...createDemoAssessment(now, this.makeId), lastSavedAt: now.toISOString() }, token);
  }

  /**
   * Opens a checked draft file in place of whatever is saved, with the same
   * safeguards as startNew. The assessment keeps its identity; it gets a
   * fresh save stamp in this browser.
   */
  openDraft(record: Assessment, token: string | null): ActionResult {
    // Never replace work that is not saved: save first, then refuse if
    // anything is still unsaved or in conflict (Ticket 10 must-fix).
    this.flush();
    if (this.dirty || this.snap.status === "conflict") return { ok: false, reason: "unsaved" };
    return this.replaceWith({ ...record, saveId: this.makeId(), lastSavedAt: this.now().toISOString() }, token);
  }

  /** The saved text exactly as stored (for downloads), or null if nothing can be read. */
  savedText(): string | null {
    if (!this.storage) return null;
    return readRaw(this.storage) ?? null;
  }

  private replaceWith(record: Assessment, token: string | null): ActionResult {
    const check = this.checkDestructive(token);
    if (!check.ok) return check;
    if (!AssessmentSchema.safeParse(record).success) return { ok: false, reason: "unavailable" };
    const result = writeSaved(this.storage!, record);
    if (!result.ok) {
      this.set({ save: { kind: "error", reason: result.reason } });
      return result;
    }
    this.clearTimer();
    this.dirty = false;
    this.lastRaw = result.raw;
    this.lastSaved = record;
    this.set({ status: "ready", record, save: { kind: "saved", at: record.lastSavedAt! }, writable: true, unsupportedVersion: undefined });
    return { ok: true };
  }

  /** Identifies the current indicator list exactly, for the import question. */
  indicatorsToken(): string | null {
    return this.snap.record ? JSON.stringify(this.snap.record.indicators) : null;
  }

  /**
   * Replaces the whole indicator list (CSV import), and nothing else.
   * `token` is indicatorsToken() from when the user was asked: if the
   * list has changed since, or this tab cannot edit, nothing happens.
   * The whole assessment is checked first; if anything fails, all
   * existing data is kept.
   */
  replaceIndicators(next: Indicator[], token: string | null): ActionResult | { ok: false; reason: "invalid" } {
    const record = this.snap.record;
    if (!record || this.snap.status !== "ready" || !this.canEdit) return { ok: false, reason: "not-allowed" };
    if (token === null || JSON.stringify(record.indicators) !== token) return { ok: false, reason: "changed" };
    if (!AssessmentSchema.safeParse({ ...record, indicators: next }).success) return { ok: false, reason: "invalid" };
    this.update((a) => {
      a.indicators = structuredClone(next);
    });
    return { ok: true };
  }

  /** Deletes the saved assessment, if it is still exactly the version the user confirmed. */
  reset(token: string | null): ActionResult {
    const check = this.checkDestructive(token);
    if (!check.ok) return check;
    if (!removeSaved(this.storage!)) return { ok: false, reason: "unavailable" };
    this.clearTimer();
    this.dirty = false;
    this.lastRaw = null;
    this.lastSaved = null;
    this.set({ status: "empty", record: null, save: { kind: "idle" }, unsupportedVersion: undefined });
    return { ok: true };
  }

  private checkDestructive(token: string | null): ActionResult {
    if (!this.storage || !this.canEdit || this.snap.status === "conflict" || this.snap.status === "loading") {
      return { ok: false, reason: "not-allowed" };
    }
    const stored = readRaw(this.storage);
    if (stored === undefined) return { ok: false, reason: "unavailable" };
    if (stored !== token || stored !== this.lastRaw) {
      // Changed since the user looked. Never throw away unsaved typing:
      // keep it on screen (conflict) for review; otherwise show the latest.
      const changeCount = this.snap.changeCount + 1;
      if (this.dirty) {
        this.clearTimer();
        this.set({ status: "conflict", changeCount });
      } else {
        this.applyStored({ changeCount });
      }
      return { ok: false, reason: "changed" };
    }
    return { ok: true };
  }

  /** Another tab changed the saved data (the browser's "storage" event). */
  externalChange(): void {
    if (!this.storage || this.snap.status === "loading") return;
    const changeCount = this.snap.changeCount + 1;
    const stored = readRaw(this.storage);
    if (this.snap.status === "ready" && this.canEdit) {
      if (stored !== this.lastRaw) {
        this.clearTimer();
        this.set({ status: "conflict", changeCount });
      }
      return;
    }
    if (this.snap.status === "conflict") {
      this.set({ changeCount });
      return;
    }
    // Read-only tab, or nothing open here: just show the latest.
    this.applyStored({ changeCount });
  }

  /** The user chose to throw away unsaved changes (before reloading). */
  discardUnsaved(): void {
    this.clearTimer();
    this.dirty = false;
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
