import { AssessmentSchema, SCHEMA_VERSION, type Assessment } from "./assessment";

/**
 * Draft files (BRIEF.md F9; TICKETS.md Ticket 10).
 * A draft file is the saved assessment as a small JSON file. It is made
 * and read in the browser only; nothing is uploaded. A file chosen by the
 * user is untrusted: it is read as data only (JSON.parse, never run) and
 * checked before anything changes.
 */

export const DRAFT_MAX_BYTES = 1024 * 1024; // 1 MB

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

/** The file's text: the saved record, nicely laid out. */
export function draftFileText(record: Assessment): string {
  return `${JSON.stringify(record, null, 2)}\n`;
}

export type DraftReadResult = { ok: true; record: Assessment } | { ok: false; message: string };

const NOT_A_DRAFT = "This file is not a Measuring What Matters draft file.";

/** The four checks: size, readable JSON, a version this app understands, the shape check. */
export function readDraftFile(bytes: Uint8Array): DraftReadResult {
  const fail = (message: string): DraftReadResult => ({ ok: false, message });
  if (bytes.length > DRAFT_MAX_BYTES) {
    return fail(`This file is too large (${Math.ceil(bytes.length / 1024)} KB). A draft file is at most 1 MB.`);
  }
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
