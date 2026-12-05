import { AssessmentSchema, SCHEMA_VERSION, type Assessment } from "./assessment";

/**
 * Draft files (BRIEF.md F9; TICKETS.md Ticket 10).
 * A draft file is the saved assessment as a small JSON file. It is made
 * and read in the browser only; nothing is uploaded. A file chosen by the
 * user is untrusted: it is read as data only (JSON.parse, never run) and
 * checked before anything changes.
 */

/**
 * One size limit for both downloading and opening a draft file: 16 MB.
 * A browser stores at most about 5.2 million characters for this app
 * (measured in Chrome), and a character takes at most 3 bytes in the file,
 * so the largest assessment a browser can hold makes a file of at most
 * about 15.7 MB. Every draft the app can save can therefore be reopened.
 */
export const DRAFT_MAX_BYTES = 16 * 1024 * 1024; // 16 MB
export const BROWSER_STORAGE_MAX_CHARS = 5 * 1024 * 1024; // about 5.2 million characters
const LIMIT_TEXT = "16 MB";

const pad = (n: number) => String(n).padStart(2, "0");

/** "PeKa Sihat (demo)" -> "PeKa-Sihat-demo": letters and digits only, joined by hyphens, at most 60 characters. */
export function fileSafeName(name: string): string {
  const safe = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // accents
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return safe || "assessment";
}

/** Local date and time, for example "2026-12-04-1645". */
export function fileStamp(now: Date): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
}

/** For example "MWM-draft-PeKa-Sihat-2026-12-04-1645.json". */
export function draftFileName(programmeName: string, now: Date): string {
  return `MWM-draft-${fileSafeName(programmeName)}-${fileStamp(now)}.json`;
}

/** For damaged or other-format saved data that the app cannot open. */
export function backupFileName(now: Date): string {
  return `MWM-saved-data-backup-${fileStamp(now)}.txt`;
}

/** The file's text: the saved record as compact JSON (the same form the browser stores). */
export function draftFileText(record: Assessment): string {
  return JSON.stringify(record);
}

export type DraftMakeResult = { ok: true; text: string; bytes: number } | { ok: false; message: string };

/**
 * Makes the draft file, or refuses if it would be larger than the app can
 * open again. Nothing is ever shortened.
 */
export function makeDraftFile(record: Assessment): DraftMakeResult {
  const text = draftFileText(record);
  const bytes = new TextEncoder().encode(text).length;
  if (bytes > DRAFT_MAX_BYTES) {
    return {
      ok: false,
      message: `This assessment is too large to save as a draft file (${Math.ceil(bytes / (1024 * 1024))} MB; the limit is ${LIMIT_TEXT}). No file was made and nothing was shortened.`,
    };
  }
  return { ok: true, text, bytes };
}

/** Checked before the browser reads a chosen file. */
export function draftSizeProblem(size: number): string | null {
  return size > DRAFT_MAX_BYTES
    ? `This file is too large (${Math.ceil(size / (1024 * 1024))} MB). A draft file is at most ${LIMIT_TEXT}.`
    : null;
}

export type DraftReadResult = { ok: true; record: Assessment } | { ok: false; message: string };

const NOT_A_DRAFT = "This file is not a Measuring What Matters draft file.";

/** The four checks: size, readable JSON, a version this app understands, the shape check. */
export function readDraftFile(bytes: Uint8Array): DraftReadResult {
  const fail = (message: string): DraftReadResult => ({ ok: false, message });
  const tooLarge = draftSizeProblem(bytes.length);
  if (tooLarge) return fail(tooLarge);
  if (bytes.length === 0) return fail("This file is empty.");

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return fail(`${NOT_A_DRAFT} It is not readable text (for example, it may be a photo or a document).`);
  }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

  let data: unknown;
  try {
    data = JSON.parse(text); // read as data only; never run
  } catch {
    return fail(`${NOT_A_DRAFT} Its contents are not in the draft file format (JSON).`);
  }
  if (data === null || typeof data !== "object" || Array.isArray(data)) return fail(NOT_A_DRAFT);

  const version = (data as { version?: unknown }).version;
  if (typeof version !== "number") return fail(NOT_A_DRAFT);
  if (version > SCHEMA_VERSION) {
    return fail(`This draft file was made with a newer version of the app (format ${version}). This version cannot open it safely.`);
  }
  if (version !== SCHEMA_VERSION) {
    return fail(`This draft file uses a format this version of the app cannot open (format ${version}).`);
  }

  const parsed = AssessmentSchema.safeParse(data);
  if (!parsed.success) {
    return fail("This draft file is damaged or incomplete, so it cannot be opened safely. Nothing has been changed.");
  }
  return { ok: true, record: parsed.data };
}
