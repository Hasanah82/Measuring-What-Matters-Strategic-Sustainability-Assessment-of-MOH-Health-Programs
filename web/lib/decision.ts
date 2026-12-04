import type { Assessment } from "./assessment";
import { DOMAINS } from "./framework";
import type { DomainNumber } from "./steps";

/**
 * The proposed decision (BRIEF.md F6; TICKETS.md Ticket 8).
 * The option is the assessment team's professional judgement. Nothing
 * here chooses, suggests or rules out an option, and nothing fills in
 * recommendations or next steps from the findings.
 */

/** Working descriptions for the toolkit, not official MOH definitions or decision criteria. */
export const DECISION_OPTIONS = [
  { id: "continue", label: "Continue", description: "Maintain the programme's current design and delivery." },
  { id: "improve", label: "Improve", description: "Maintain the programme with targeted improvements to address identified findings." },
  { id: "redesign", label: "Redesign", description: "Make substantial changes to the programme's design or delivery model." },
  { id: "scale", label: "Scale", description: "Expand the programme's reach, coverage or implementation." },
  { id: "stop", label: "Stop", description: "Discontinue the programme or plan its phase-out." },
] as const;

export type DecisionOptionId = (typeof DECISION_OPTIONS)[number]["id"];

export const PROPOSED_NOTE =
  "This is a proposed recommendation. It does not replace professional judgement or authorised management decisions.";

export interface EvidenceGapReminder {
  domain: DomainNumber;
  name: string;
  /** Questions answered "Insufficient evidence" in this domain. */
  insufficientEvidenceQuestions: number;
  /** Linked indicators marked "No data" in this domain. */
  noDataIndicators: number;
  /** Questions not answered yet in this domain (a reminder only). */
  unansweredQuestions: number;
}

/**
 * The reminder shown on the Decision page: evidence gaps per domain only,
 * in order 1-5. Deliberately no strengths or concerns counts, no totals
 * and nothing that could steer the choice.
 */
export function evidenceGapReminder(record: Assessment): EvidenceGapReminder[] {
  return DOMAINS.map((d) => {
    const answers = record.domains[String(d.number)].answers;
    const responses = d.questions.map((q) => answers[q.id].response);
    return {
      domain: d.number,
      name: d.name,
      insufficientEvidenceQuestions: responses.filter((r) => r === "insufficient").length,
      noDataIndicators: record.indicators.filter((i) => i.domain === d.number && i.targetMet === "no_data").length,
      unansweredQuestions: responses.filter((r) => r === null).length,
    };
  });
}

export const MAX_RECOMMENDATIONS = 100;
export const MAX_NEXT_STEPS = 100;

export function newNextStep(id: string) {
  return { id, action: "", responsible: "", timeframe: "" };
}
