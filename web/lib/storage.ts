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
  const raw = readRaw(storage);
  return raw === undefined ? { kind: "unavailable" } : parseSaved(raw);
}

/** The saved text exactly as stored, null if nothing is saved, or undefined if it cannot be read. */
export function readRaw(storage: StorageLike): string | null | undefined {
  try {
    return storage.getItem(STORAGE_KEY);
  } catch {
    return undefined;
  }
}

/** Writes the record and returns the exact text written. */
export function writeSaved(
  storage: StorageLike,
  record: Assessment,
): { ok: true; raw: string } | { ok: false; reason: "full" | "unavailable" } {
  const raw = JSON.stringify(record);
  try {
    storage.setItem(STORAGE_KEY, raw);
    return { ok: true, raw };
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

/**
 * The browser's local storage if it can be READ, otherwise null.
 * Whether it can also be written is checked separately (isWritable),
 * so a full storage never stops a saved assessment being opened.
 */
export function getBrowserStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    const s = window.localStorage;
    s.getItem(STORAGE_KEY);
    return s;
  } catch {
    return null;
  }
}

/** True if a small test value can be written and removed. */
export function isWritable(storage: StorageLike): boolean {
  const probe = "mwm.storage-check";
  try {
    storage.setItem(probe, "1");
    storage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}
