import type { Assessment, Indicator } from "./assessment";
import { DOMAINS } from "./framework";
import type { DomainNumber } from "./steps";

/**
 * Completion tracking for one domain: how many of its guided questions
 * have an answer. "Not applicable" is a real answer, so it counts.
 * This is a progress count only, never a measure of performance, and it
 * is never added up across domains.
 */
export function answeredCount(record: Assessment, domain: DomainNumber): { answered: number; questions: number } {
  const d = DOMAINS.find((x) => x.number === domain)!;
  const answers = record.domains[String(domain)].answers;
  const answered = d.questions.filter((q) => answers[q.id]?.response != null).length;
  return { answered, questions: d.questions.length };
}

/**
 * For the domain page: the same indicators with key indicators first;
 * otherwise the existing order is kept.
 */
export function linkedIndicatorsKeyFirst(record: Assessment, domain: DomainNumber): Indicator[] {
  const linked = indicatorsForDomain(record, domain);
  return [...linked.filter((i) => i.keyIndicator === true), ...linked.filter((i) => i.keyIndicator !== true)];
}

/** The indicators the team (or a CSV suggestion) has linked to this domain, in list order. */
export function indicatorsForDomain(record: Assessment, domain: DomainNumber): Indicator[] {
  return record.indicators.filter((i) => i.domain === domain);
}
