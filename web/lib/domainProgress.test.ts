import { describe, expect, it } from "vitest";
import { createEmptyAssessment } from "./assessment";
import { answeredCount, indicatorsForDomain, linkedIndicatorsKeyFirst } from "./domainProgress";
import { acceptSuggestedDomain, newIndicator } from "./existingData";
import { DOMAINS } from "./framework";
import { listUnsavedChanges } from "./unsaved";

const NOW = new Date("2026-12-03T09:00:00.000Z");

describe("progress count (completion tracking only)", () => {
  it("starts at 0 of 3 for every domain", () => {
    const a = createEmptyAssessment(NOW);
    for (const d of DOMAINS) expect(answeredCount(a, d.number)).toEqual({ answered: 0, questions: 3 });
  });

  it("counts any chosen response, including Not applicable and Insufficient evidence", () => {
    const a = createEmptyAssessment(NOW);
    a.domains["2"].answers["2.1"].response = "not_applicable";
    a.domains["2"].answers["2.3"].response = "insufficient";
    expect(answeredCount(a, 2)).toEqual({ answered: 2, questions: 3 });
  });

  it("does not count text without a response, and is per domain only", () => {
    const a = createEmptyAssessment(NOW);
    a.domains["1"].answers["1.1"].evidence = "Made-up evidence";
    a.domains["3"].answers["3.1"].response = "supported";
    expect(answeredCount(a, 1).answered).toBe(0);
    expect(answeredCount(a, 3).answered).toBe(1);
  });

  it("returns only a count and the number of questions: no score, percentage or rating", () => {
    expect(Object.keys(answeredCount(createEmptyAssessment(NOW), 1)).sort()).toEqual(["answered", "questions"]);
  });
});

describe("indicators linked to a domain", () => {
  it("lists only that domain's indicators, in list order, including suggested ones", () => {
    const a = createEmptyAssessment(NOW);
    a.indicators.push(
      { ...newIndicator("a"), code: "A", domain: 1 },
      { ...newIndicator("b"), code: "B", domain: 2, domainSuggested: true },
      { ...newIndicator("c"), code: "C", domain: 1 },
      { ...newIndicator("d"), code: "D", domain: null },
    );
    expect(indicatorsForDomain(a, 1).map((i) => i.code)).toEqual(["A", "C"]);
    expect(indicatorsForDomain(a, 2).map((i) => i.code)).toEqual(["B"]);
    expect(indicatorsForDomain(a, 5)).toEqual([]);
  });
});

describe("unsaved-changes names for domain answers", () => {
  it("names the domain, question and field", () => {
    const saved = createEmptyAssessment(NOW);
    const now = structuredClone(saved);
    now.domains["2"].answers["2.1"].response = "insufficient";
    now.domains["2"].answers["2.1"].evidence = "Made-up evidence";
    now.domains["2"].challenges = "Made-up challenge";
    now.domains["2"].evidenceGaps = "Made-up gap";
    expect(listUnsavedChanges(saved, now)).toEqual([
      { label: "Domain 2, question 2.1: Response", value: "Insufficient evidence" },
      { label: "Domain 2, question 2.1: Supporting evidence", value: "Made-up evidence" },
      { label: "Domain 2: Implementation challenges", value: "Made-up challenge" },
      { label: "Domain 2: Evidence gaps / missing information", value: "Made-up gap" },
    ]);
  });
});

describe("Ticket 11: key indicators first, Accept suggestion", () => {
  it("lists key indicators first on the domain page, otherwise keeping the order", () => {
    const a = createEmptyAssessment(NOW);
    a.indicators.push(
      { ...newIndicator("a"), code: "A", domain: 1, keyIndicator: false },
      { ...newIndicator("b"), code: "B", domain: 1, keyIndicator: true },
      { ...newIndicator("c"), code: "C", domain: 1, keyIndicator: null },
      { ...newIndicator("d"), code: "D", domain: 1, keyIndicator: true },
    );
    expect(linkedIndicatorsKeyFirst(a, 1).map((i) => i.code)).toEqual(["B", "D", "A", "C"]);
    expect(indicatorsForDomain(a, 1).map((i) => i.code)).toEqual(["A", "B", "C", "D"]); // list order unchanged elsewhere
  });

  it("Accept suggestion keeps the domain and removes the 'suggested' mark", () => {
    const i = { ...newIndicator("s"), domain: 2 as const, domainSuggested: true };
    acceptSuggestedDomain(i);
    expect(i).toMatchObject({ domain: 2, domainSuggested: false });
  });
});

