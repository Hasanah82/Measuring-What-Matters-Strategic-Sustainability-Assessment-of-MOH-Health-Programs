import type { Assessment, Indicator } from "./assessment";
import { DOMAINS, type ResponseId } from "./framework";
import type { DomainNumber } from "./steps";

/**
 * The summary rules (ARCHITECTURE.md section 4; TICKETS.md Ticket 7).
 *
 * This function only GROUPS and COUNTS. It never weighs, totals, rates,
 * ranks or labels a domain or the programme. Counts are per domain only.
 * Domains stay in order 1-5 and groups in a fixed order; nothing is
 * sorted by results. It reads the record and changes nothing.
 */

export const SUMMARY_GROUPS = [
  { id: "strength", label: "Strengths", response: "supported" },
  { id: "attention", label: "Areas for attention", response: "partial" },
  { id: "concern", label: "Concerns", response: "not_supported" },
  { id: "gap", label: "Evidence gaps", response: "insufficient" },
  { id: "notApplicable", label: "Not applicable", response: "not_applicable" },
  { id: "incomplete", label: "Incomplete", response: null },
] as const satisfies readonly { id: string; label: string; response: ResponseId | null }[];

export type GroupId = (typeof SUMMARY_GROUPS)[number]["id"];

export const EVIDENCE_GAP_NOTE = "An evidence gap is a finding, not a sign of poor performance.";

/** Which group a response belongs to. "Insufficient evidence" is always an evidence gap, never a concern. */
export function groupFor(response: ResponseId | null): GroupId {
  return SUMMARY_GROUPS.find((g) => g.response === response)!.id;
}

export interface SummaryItem {
  questionId: string;
  questionText: string;
  response: ResponseId | null;
  evidence: string;
  interpretation: string;
  remarks: string;
}

/** An indicator as shown in the summary (read-only). */
export interface SummaryIndicator {
  code: string;
  indicator: string;
  targetMet: Indicator["targetMet"];
  domainSuggested: boolean;
}

export type TargetMetCountKey = "yes" | "partly" | "no" | "no_data" | "notChosen";

export interface DomainSummary {
  domain: DomainNumber;
  name: string;
  /** Questions in each group, in question order. */
  groups: Record<GroupId, SummaryItem[]>;
  /** Number of questions in each group, for this domain only. */
  questionCounts: Record<GroupId, number>;
  challenges: string;
  evidenceGaps: string;
  /** Number of linked indicators for each "Target met?" value, for this domain only. */
  indicatorCounts: Record<TargetMetCountKey, number>;
  keyIndicators: SummaryIndicator[];
  /** Linked indicators with "No data": listed under this domain's evidence gaps. */
  noDataIndicators: SummaryIndicator[];
  /** Linked indicators whose domain is still the app's suggestion (not yet reviewed). */
  suggestedIndicators: SummaryIndicator[];
}

export interface Summary {
  /** Always the five domains, in order 1-5. */
  domains: DomainSummary[];
  /** Indicators not linked to any domain, so nothing disappears silently. */
  unlinkedIndicators: SummaryIndicator[];
}

function asSummaryIndicator(i: Indicator): SummaryIndicator {
  return { code: i.code, indicator: i.indicator, targetMet: i.targetMet, domainSuggested: i.domainSuggested };
}

export function summarise(record: Assessment): Summary {
  const domains = DOMAINS.map((d): DomainSummary => {
    const saved = record.domains[String(d.number)];
    const groups = Object.fromEntries(SUMMARY_GROUPS.map((g) => [g.id, [] as SummaryItem[]])) as Record<GroupId, SummaryItem[]>;
    for (const q of d.questions) {
      const a = saved.answers[q.id];
      groups[groupFor(a.response)].push({
        questionId: q.id,
        questionText: q.text,
        response: a.response,
        evidence: a.evidence,
        interpretation: a.interpretation,
        remarks: a.remarks,
      });
    }
    const questionCounts = Object.fromEntries(SUMMARY_GROUPS.map((g) => [g.id, groups[g.id].length])) as Record<GroupId, number>;

    const linked = record.indicators.filter((i) => i.domain === d.number);
    const indicatorCounts: Record<TargetMetCountKey, number> = { yes: 0, partly: 0, no: 0, no_data: 0, notChosen: 0 };
    for (const i of linked) indicatorCounts[i.targetMet ?? "notChosen"]++;

    return {
      domain: d.number,
      name: d.name,
      groups,
      questionCounts,
      challenges: saved.challenges,
      evidenceGaps: saved.evidenceGaps,
      indicatorCounts,
      keyIndicators: linked.filter((i) => i.keyIndicator === true).map(asSummaryIndicator),
      noDataIndicators: linked.filter((i) => i.targetMet === "no_data").map(asSummaryIndicator),
      suggestedIndicators: linked.filter((i) => i.domainSuggested).map(asSummaryIndicator),
    };
  });
  return {
    domains,
    unlinkedIndicators: record.indicators.filter((i) => i.domain === null).map(asSummaryIndicator),
  };
}
