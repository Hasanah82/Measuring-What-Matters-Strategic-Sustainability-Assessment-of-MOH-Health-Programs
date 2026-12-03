import { AssessmentSchema, SCHEMA_VERSION, type Assessment } from "./assessment";

/**
 * Reading and writing the one saved assessment in the browser's local
 * storage. Local storage stays on this computer; nothing here sends data
 * anywhere, and nothing here writes to the console.
 */
export const STORAGE_KEY = "mwm.assessment";

/** The parts of the browser's Storage that we use (easy to fake in tests). */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type ReadResult =
  | { kind: "empty" }
  | { kind: "ok"; record: Assessment }
  | { kind: "damaged" }
  | { kind: "unsupported"; version: number }
  | { kind: "unavailable" };

export type WriteResult = { ok: true } | { ok: false; reason: "full" | "unavailable" };

/** Checks saved text. Never repairs or guesses: anything wrong is reported. */
export function parseSaved(raw: string | null): ReadResult {
  if (raw === null) return { kind: "empty" };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { kind: "damaged" };
  }
  const version = (data as { version?: unknown } | null)?.version;
  if (typeof version === "number" && version !== SCHEMA_VERSION) {
    return { kind: "unsupported", version };
  }
  const result = AssessmentSchema.safeParse(data);
  return result.success ? { kind: "ok", record: result.data } : { kind: "damaged" };
}

export function readSaved(storage: StorageLike): ReadResult {
  try {
    return parseSaved(storage.getItem(STORAGE_KEY));
  } catch {
    return { kind: "unavailable" };
  }
}

export function writeSaved(storage: StorageLike, record: Assessment): WriteResult {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(record));
    return { ok: true };
  } catch (e) {
    const name = (e as { name?: string } | null)?.name ?? "";
    return { ok: false, reason: /quota/i.test(name) ? "full" : "unavailable" };
  }
}

export function removeSaved(storage: StorageLike): boolean {
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** The browser's local storage, or null if it is blocked or missing. */
export function getBrowserStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    const s = window.localStorage;
    const probe = "mwm.storage-check";
    s.setItem(probe, "1");
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}
