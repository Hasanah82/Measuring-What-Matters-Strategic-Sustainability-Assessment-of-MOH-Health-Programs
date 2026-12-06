import type { Assessment, Expenditure, Indicator } from "./assessment";
import { DOMAINS, RESPONSE_OPTIONS } from "./framework";
import {
  EXPENDITURE_FIELDS,
  INDICATOR_CHOICE_LABELS,
  INDICATOR_TEXT_FIELDS,
  expenditureName,
  indicatorName,
} from "./existingData";
import { PROFILE_FIELDS } from "./profileFields";

export interface UnsavedItem {
  /** Plain-English name of the field, for example "Programme name". */
  label: string;
  /** What is on screen now (not saved). */
  value: string;
}

const TOP_LABELS = new Map<string, string>([
  ...PROFILE_FIELDS.map((f): [string, string] => [`profile.${f.key}`, f.label]),
  ["outcomeEvidence", "Outcome data: available outcome evidence"],
  ["outcomeSource", "Outcome data: source"],
]);

const INDICATOR_LABELS = new Map<string, string>([
  ...INDICATOR_TEXT_FIELDS.map((f): [string, string] => [f.key, f.label]),
  ...Object.entries(INDICATOR_CHOICE_LABELS),
]);
const EXPENDITURE_LABELS = new Map<string, string>(EXPENDITURE_FIELDS.map((f) => [f.key, f.label]));

function show(key: string, v: unknown): string {
  if (v === null || v === undefined) return "(not chosen)";
  if (key === "domain") return DOMAINS.find((d) => d.number === v)?.name ?? String(v);
  if (key === "keyIndicator") return v ? "Yes" : "No";
  if (key === "targetMet") return ({ yes: "Yes", partly: "Partly", no: "No", no_data: "No data" } as Record<string, string>)[String(v)] ?? String(v);
  if (key === "response") return RESPONSE_OPTIONS.find((o) => o.id === v)?.label ?? String(v);
  if (typeof v === "string") return v === "" ? "(blank)" : v;
  return String(v);
}

const ANSWER_LABELS: Record<string, string> = {
  response: "Response",
  evidence: "Supporting evidence",
  interpretation: "Interpretation",
  remarks: "Remarks",
};

/** "Domain 2, question 2.1: Response" or "Domain 2: Implementation challenges". */
function domainLabel(path: string[]): string | null {
  if (path[0] !== "domains") return null;
  const [, d, part, qid, field] = path;
  if (part === "answers" && qid && field) return `Domain ${d}, question ${qid}: ${ANSWER_LABELS[field] ?? field}`;
  if (part === "challenges") return `Domain ${d}: Implementation challenges`;
  if (part === "evidenceGaps") return `Domain ${d}: Evidence gaps / missing information`;
  return null;
}

const SKIP_TOP = new Set(["saveId", "lastSavedAt", "version", "assessmentId", "createdAt", "indicators", "expenditure", "decision"]);

const NEXT_STEP_LABELS = new Map<string, string>([
  ["action", "Action"],
  ["responsible", "Responsible (role or designation)"],
  ["timeframe", "Timeframe"],
]);

/** Decision fields: option, justification, recommendations (by position) and next steps (by id). */
function compareDecision(saved: Assessment | null, current: Assessment, items: UnsavedItem[]) {
  const before = saved?.decision;
  const now = current.decision;
  if (before?.option !== now.option) {
    items.push({ label: "Decision: Proposed option", value: now.option ? now.option.charAt(0).toUpperCase() + now.option.slice(1) : "(not chosen)" });
  }
  if ((before?.justification ?? "") !== now.justification) {
    items.push({ label: "Decision: Justification", value: show("justification", now.justification) });
  }
  const oldRecs = before?.recommendations ?? [];
  now.recommendations.forEach((r, i) => {
    if (i >= oldRecs.length) items.push({ label: `Recommendation ${i + 1} (new; numbered by position)`, value: show("rec", r) });
    else if (oldRecs[i] !== r) items.push({ label: `Recommendation ${i + 1} (numbered by position)`, value: show("rec", r) });
  });
  for (let i = now.recommendations.length; i < oldRecs.length; i++) {
    items.push({ label: `Recommendation ${i + 1} (numbered by position)`, value: "(removed)" });
  }
  compareRows(before?.nextSteps ?? [], now.nextSteps, (_r, n) => `Next step ${n}`, NEXT_STEP_LABELS, items);
}

/** Compares rows by their permanent id, so added, removed and changed rows are named clearly. */
function compareRows<T extends { id: string }>(
  saved: T[],
  current: T[],
  name: (row: T, position: number) => string,
  labels: Map<string, string>,
  items: UnsavedItem[],
) {
  const before = new Map(saved.map((r) => [r.id, r]));
  const nowIds = new Set(current.map((r) => r.id));
  current.forEach((row, i) => {
    const old = before.get(row.id);
    const rowName = name(row, i + 1);
    let listedForThisRow = 0;
    for (const key of Object.keys(row) as (keyof T & string)[]) {
      if (key === "id" || key === "domainSuggested") continue;
      const value = row[key];
      // For a new row, anything entered or chosen counts, including an explicit "No" (false).
      if (old ? old[key] !== value : value !== "" && value !== null) {
        items.push({ label: `${rowName}${old ? "" : " (new)"}: ${labels.get(key) ?? key}`, value: show(key, value) });
        listedForThisRow++;
      }
    }
    if (!old && listedForThisRow === 0) {
      items.push({ label: `${rowName} (new)`, value: "(added, nothing entered yet)" });
    }
  });
  saved.forEach((row, i) => {
    if (!nowIds.has(row.id)) items.push({ label: name(row, i + 1), value: "(removed)" });
  });
}

/**
 * Lists every field that differs between the last saved version and what
 * is on screen, so the user can review and copy unsaved work. Nothing is
 * sent anywhere; this only compares two copies held in the browser.
 */
export function listUnsavedChanges(saved: Assessment | null, current: Assessment | null): UnsavedItem[] {
  if (!current) return [];
  const items: UnsavedItem[] = [];

  function walk(a: unknown, b: unknown, path: string[]) {
    if (path.length === 1 && SKIP_TOP.has(path[0])) return;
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
      items.push({ label: TOP_LABELS.get(key) ?? domainLabel(path) ?? key, value: show(path[path.length - 1], b) });
    }
  }

  walk(saved, current, []);
  compareRows<Indicator>(saved?.indicators ?? [], current.indicators, indicatorName, INDICATOR_LABELS, items);
  compareRows<Expenditure>(saved?.expenditure ?? [], current.expenditure, expenditureName, EXPENDITURE_LABELS, items);
  compareDecision(saved, current, items);
  return items;
}

/** The unsaved changes as plain text, ready to paste somewhere safe. */
export function unsavedAsText(items: UnsavedItem[]): string {
  return items.map((i) => `${i.label}:\n${i.value}`).join("\n\n");
}
