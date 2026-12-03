import type { Assessment } from "./assessment";
import { PROFILE_FIELDS } from "./profileFields";

export interface UnsavedItem {
  /** Plain-English name of the field, for example "Programme name". */
  label: string;
  /** What is on screen now (not saved). */
  value: string;
}

const PROFILE_LABELS = new Map<string, string>(PROFILE_FIELDS.map((f) => [`profile.${f.key}`, f.label]));

function show(v: unknown): string {
  if (v === null || v === undefined) return "(not chosen)";
  if (typeof v === "string") return v === "" ? "(blank)" : v;
  return String(v);
}

/**
 * Lists every field that differs between the last saved version and what
 * is on screen, so the user can review and copy unsaved work. Nothing is
 * sent anywhere; this only compares two copies held in the browser.
 */
export function listUnsavedChanges(saved: Assessment | null, current: Assessment | null): UnsavedItem[] {
  if (!current) return [];
  const items: UnsavedItem[] = [];
  const skip = new Set(["saveId", "lastSavedAt", "version", "assessmentId", "createdAt"]);

  function walk(a: unknown, b: unknown, path: string[]) {
    if (path.length === 1 && skip.has(path[0])) return;
    if (b !== null && typeof b === "object") {
      const keys = new Set([
        ...Object.keys(b as object),
        ...(a !== null && typeof a === "object" ? Object.keys(a as object) : []),
      ]);
      for (const k of keys) {
        walk(
          a !== null && typeof a === "object" ? (a as Record<string, unknown>)[k] : undefined,
          (b as Record<string, unknown>)[k],
          [...path, k],
        );
      }
      return;
    }
    if (a !== b) {
      const key = path.join(".");
      items.push({ label: PROFILE_LABELS.get(key) ?? key, value: show(b) });
    }
  }

  walk(saved, current, []);
  return items;
}

/** The unsaved changes as plain text, ready to paste somewhere safe. */
export function unsavedAsText(items: UnsavedItem[]): string {
  return items.map((i) => `${i.label}:\n${i.value}`).join("\n\n");
}
