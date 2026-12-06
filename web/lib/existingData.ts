import type { Expenditure, Indicator } from "./assessment";

/**
 * Existing programme data (BRIEF.md F2): indicators and expenditure.
 * Every figure is text, kept exactly as typed. Nothing here calculates,
 * adds up or compares figures.
 */

export const MAX_INDICATORS = 1000;
export const MAX_EXPENDITURE_ROWS = 100;

type TextKind = "text" | "textarea";

/** The free-text indicator fields, in screen order, with their labels. */
export const INDICATOR_TEXT_FIELDS: { key: keyof Indicator; label: string; kind: TextKind; hint?: string }[] = [
  { key: "code", label: "Code", kind: "text" },
  { key: "indicator", label: "Indicator", kind: "textarea" },
  { key: "level", label: "Level (GMEC Peringkat)", kind: "text" },
  { key: "gmecDimension", label: "GMEC dimension", kind: "text" },
  { key: "frequency", label: "Frequency", kind: "text" },
  { key: "target", label: "Target", kind: "text", hint: 'Exactly as written in the source, for example "95-110%"' },
  { key: "achievement", label: "Achievement", kind: "text", hint: "Exactly as written in the source" },
  { key: "period", label: "Period", kind: "text" },
  { key: "source", label: "Source", kind: "text" },
  { key: "remarks", label: "Remarks", kind: "textarea" },
];

/** Labels for the indicator choice fields (null always means "not yet chosen"). */
export const INDICATOR_CHOICE_LABELS = {
  type: "Type",
  domain: "Sustainability domain",
  keyIndicator: "Key indicator",
  targetMet: "Target met?",
} as const;

export const EXPENDITURE_FIELDS: { key: keyof Expenditure; label: string; kind: TextKind }[] = [
  { key: "year", label: "Financial year / Reporting period", kind: "text" },
  { key: "budgetAllocated", label: "Budget allocated", kind: "text" },
  { key: "actualSpending", label: "Actual spending", kind: "text" },
  { key: "opex", label: "Of which OPEX", kind: "text" },
  { key: "capex", label: "Of which CAPEX", kind: "text" },
  { key: "source", label: "Source", kind: "text" },
  { key: "remarks", label: "Remarks", kind: "textarea" },
];

/** A new, empty indicator. Every text blank (Level too), every choice not yet chosen. */
export function newIndicator(id: string): Indicator {
  return {
    id,
    code: "",
    indicator: "",
    level: "",
    gmecDimension: "",
    type: null,
    frequency: "",
    target: "",
    achievement: "",
    period: "",
    source: "",
    remarks: "",
    domain: null,
    domainSuggested: false,
    keyIndicator: null,
    targetMet: null,
  };
}

/** A new, empty expenditure row. */
export function newExpenditure(id: string): Expenditure {
  return { id, year: "", budgetAllocated: "", actualSpending: "", opex: "", capex: "", source: "", remarks: "" };
}

/** Choosing a domain by hand: it is no longer just the app's suggestion. */
export function setIndicatorDomain(indicator: Indicator, domain: Indicator["domain"]): void {
  indicator.domain = domain;
  indicator.domainSuggested = false;
}

/** The team confirms the app's suggested domain without changing it ("Accept suggestion"). */
export function acceptSuggestedDomain(indicator: Indicator): void {
  if (indicator.domain !== null) indicator.domainSuggested = false;
}

/** How a row is named on screen: by its code or period if given, otherwise by its position. */
export function indicatorName(indicator: Indicator, position: number): string {
  return indicator.code.trim() ? `Indicator ${indicator.code.trim()}` : `Indicator ${position}`;
}

export function expenditureName(row: Expenditure, position: number): string {
  return row.year.trim() ? `Expenditure ${row.year.trim()}` : `Expenditure row ${position}`;
}
