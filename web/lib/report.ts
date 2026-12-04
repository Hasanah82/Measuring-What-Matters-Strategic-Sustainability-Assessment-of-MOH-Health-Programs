import type { Assessment, Indicator } from "./assessment";
import { DOMAINS } from "./framework";
import type { DomainNumber } from "./steps";

/**
 * The printable report (TICKETS.md Ticket 9). Reads the record only.
 * Existing data only, no new fields; nothing is calculated, totalled or rated.
 */

export const REPORT_TITLE = "Measuring What Matters: Sustainability Assessment Report";

/** Printed at the foot of every page (see globals.css). */
export const REPORT_FOOTER =
  "Proposed recommendation, not an authorised decision. Illustrative, not official MOH data. Handle according to MOH document rules.";

export interface IndicatorGroup {
  /** null = not linked to a domain */
  domain: DomainNumber | null;
  name: string;
  indicators: Indicator[];
}

/** For the Annex: domains 1-5 in order, then indicators not linked to a domain. List order kept within each group. */
export function indicatorsByDomain(record: Assessment): IndicatorGroup[] {
  const groups: IndicatorGroup[] = DOMAINS.map((d) => ({
    domain: d.number,
    name: `Domain ${d.number}: ${d.name}`,
    indicators: record.indicators.filter((i) => i.domain === d.number),
  }));
  groups.push({ domain: null, name: "Not linked to a domain", indicators: record.indicators.filter((i) => i.domain === null) });
  return groups;
}

/** For the main section: key indicators only, in list order. */
export function keyIndicators(record: Assessment): Indicator[] {
  return record.indicators.filter((i) => i.keyIndicator === true);
}

export function domainName(domain: DomainNumber | null): string {
  if (domain === null) return "Not linked to a domain";
  return `${domain}. ${DOMAINS.find((d) => d.number === domain)!.name}`;
}

export type PrintBlock = null | "conflict" | "unsaved";

/**
 * The report may only be printed when what is on screen is exactly the
 * saved assessment: no unsaved changes (for example after a failed save)
 * and no conflict with another tab. Otherwise a printout could show
 * information that is not saved, or does not match the saved version.
 */
export function reportPrintBlock(status: string, hasUnsavedChanges: boolean): PrintBlock {
  if (status === "conflict") return "conflict";
  if (hasUnsavedChanges) return "unsaved";
  return null;
}
