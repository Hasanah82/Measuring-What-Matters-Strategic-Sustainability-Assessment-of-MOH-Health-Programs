import { describe, expect, it } from "vitest";
import { createEmptyAssessment } from "./assessment";
import { createDemoAssessment } from "./demo";
import { newIndicator } from "./existingData";
import { RESPONSE_IDS } from "./framework";
import { SUMMARY_GROUPS, groupFor, summarise, type GroupId } from "./summary";

const NOW = new Date("2026-12-04T09:00:00.000Z");
let n = 0;
const makeId = () => `id-${String(++n).padStart(8, "0")}`;
const ids = (d: ReturnType<typeof summarise>["domains"][number], g: GroupId) => d.groups[g].map((i) => i.questionId);

describe("summary rules follow ARCHITECTURE.md section 4 exactly", () => {
  it("maps each response to its group", () => {
    expect(groupFor("supported")).toBe("strength");
    expect(groupFor("partial")).toBe("attention");
    expect(groupFor("not_supported")).toBe("concern");
    expect(groupFor("insufficient")).toBe("gap");
    expect(groupFor("not_applicable")).toBe("notApplicable");
    expect(groupFor(null)).toBe("incomplete");
  });

  it("'Insufficient evidence' goes to evidence gaps, never to concerns", () => {
    const a = createEmptyAssessment(NOW, makeId);
    for (const q of ["1.1", "1.2", "1.3"]) a.domains["1"].answers[q].response = "insufficient";
    const d1 = summarise(a).domains[0];
    expect(ids(d1, "gap")).toEqual(["1.1", "1.2", "1.3"]);
    expect(d1.groups.concern).toEqual([]);
  });

  it("keeps the group order fixed and every response has exactly one group", () => {
    expect(SUMMARY_GROUPS.map((g) => g.label)).toEqual([
      "Strengths", "Areas for attention", "Concerns", "Evidence gaps", "Not applicable", "Incomplete",
    ]);
    expect(new Set(SUMMARY_GROUPS.map((g) => g.response))).toEqual(new Set([...RESPONSE_IDS, null]));
  });
});

describe("main path: the PeKa Sihat demo is grouped correctly", () => {
  const s = summarise(createDemoAssessment(NOW, makeId));
  const [d1, d2, d3, d4, d5] = s.domains;

  it("keeps domains in order 1-5", () => {
    expect(s.domains.map((d) => d.domain)).toEqual([1, 2, 3, 4, 5]);
  });

  it("groups each domain's questions as the team answered them", () => {
    expect([ids(d1, "attention"), ids(d1, "concern"), ids(d1, "gap")]).toEqual([["1.1"], ["1.2"], ["1.3"]]);
    expect([ids(d2, "strength"), ids(d2, "attention"), ids(d2, "gap")]).toEqual([["2.1"], ["2.2"], ["2.3"]]);
    expect([ids(d3, "attention"), ids(d3, "notApplicable")]).toEqual([["3.1", "3.2"], ["3.3"]]);
    expect([ids(d4, "strength"), ids(d4, "attention"), ids(d4, "concern")]).toEqual([["4.1"], ["4.2"], ["4.3"]]);
    expect([ids(d5, "gap"), ids(d5, "attention"), ids(d5, "incomplete")]).toEqual([["5.1"], ["5.2"], ["5.3"]]);
  });

  it("counts questions per domain only", () => {
    expect(d3.questionCounts).toEqual({ strength: 0, attention: 2, concern: 0, gap: 0, notApplicable: 1, incomplete: 0 });
    for (const d of s.domains) expect(Object.values(d.questionCounts).reduce((x, y) => x + y, 0)).toBe(3);
  });

  it("counts indicators per domain by Target met?, and lists key and No data indicators", () => {
    expect(d1.indicatorCounts).toEqual({ yes: 0, partly: 1, no: 1, no_data: 0, notChosen: 0 });
    expect(d2.indicatorCounts).toEqual({ yes: 1, partly: 0, no: 0, no_data: 0, notChosen: 1 });
    expect(d5.indicatorCounts).toEqual({ yes: 0, partly: 0, no: 0, no_data: 2, notChosen: 0 });
    expect(d1.keyIndicators.map((i) => i.code)).toEqual(["DEMO-03", "DEMO-04"]);
    expect(d5.noDataIndicators.map((i) => i.code)).toEqual(["DEMO-02", "DEMO-10"]);
  });

  it("keeps the evidence, interpretation and remarks in full", () => {
    expect(d3.groups.notApplicable[0].remarks).toMatch(/^In this fictional example/);
    expect(d1.groups.attention[0].evidence).toMatch(/^Screening reach met \(DEMO-01\)/);
  });

  it("keeps a suggested domain marked as suggested wherever the indicator is listed", () => {
    const demo = createDemoAssessment(NOW, makeId);
    const i06 = demo.indicators.find((i) => i.code === "DEMO-06")!;
    i06.keyIndicator = true; // so it appears in the key-indicator list
    i06.targetMet = "no_data"; // and under evidence gaps
    const d2 = summarise(demo).domains[1];
    expect(d2.keyIndicators.find((i) => i.code === "DEMO-06")?.domainSuggested).toBe(true);
    expect(d2.noDataIndicators.find((i) => i.code === "DEMO-06")?.domainSuggested).toBe(true);
  });
});

describe("edge cases", () => {
  it("an empty assessment shows everything as incomplete, without errors", () => {
    const s = summarise(createEmptyAssessment(NOW, makeId));
    for (const d of s.domains) {
      expect(d.questionCounts).toEqual({ strength: 0, attention: 0, concern: 0, gap: 0, notApplicable: 0, incomplete: 3 });
      expect(d.indicatorCounts).toEqual({ yes: 0, partly: 0, no: 0, no_data: 0, notChosen: 0 });
    }
    expect(s.unlinkedIndicators).toEqual([]);
  });

  it("lists indicators not linked to any domain", () => {
    const a = createEmptyAssessment(NOW, makeId);
    a.indicators.push({ ...newIndicator("i1"), code: "LOOSE-1", indicator: "Not linked (made-up)" });
    expect(summarise(a).unlinkedIndicators.map((i) => i.code)).toEqual(["LOOSE-1"]);
  });

  it("never sorts domains by results", () => {
    const a = createEmptyAssessment(NOW, makeId);
    a.domains["5"].answers["5.1"].response = "supported";
    a.domains["1"].answers["1.1"].response = "not_supported";
    expect(summarise(a).domains.map((d) => d.domain)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("no score of any kind (house rule 3)", () => {
  const s = summarise(createDemoAssessment(NOW, makeId));
  const keys = JSON.stringify(s).match(/"[A-Za-z_]+":/g) ?? [];

  it("the summary output has no total, average, percentage, score, rating, rank, verdict or overall field", () => {
    for (const k of keys) {
      expect(k.toLowerCase()).not.toMatch(/total|average|mean|percent|ratio|score|rating|rank|verdict|overall|status|level|grade/);
    }
  });

  it("has no field that combines domains: only the five domains and the unlinked list", () => {
    expect(Object.keys(s)).toEqual(["domains", "unlinkedIndicators"]);
  });
});

describe("Ticket 11: exact summary structure, suggestions, record unchanged", () => {
  const demo = createDemoAssessment(NOW, makeId);

  it("has exactly the permitted structure: nothing else can creep in", () => {
    const s = summarise(demo);
    expect(Object.keys(s)).toEqual(["domains", "unlinkedIndicators"]);
    for (const d of s.domains) {
      expect(Object.keys(d)).toEqual([
        "domain", "name", "groups", "questionCounts", "challenges", "evidenceGaps",
        "indicatorCounts", "keyIndicators", "noDataIndicators", "suggestedIndicators",
      ]);
      expect(Object.keys(d.groups)).toEqual(["strength", "attention", "concern", "gap", "notApplicable", "incomplete"]);
      expect(Object.keys(d.questionCounts)).toEqual(["strength", "attention", "concern", "gap", "notApplicable", "incomplete"]);
      expect(Object.keys(d.indicatorCounts)).toEqual(["yes", "partly", "no", "no_data", "notChosen"]);
      for (const item of Object.values(d.groups).flat()) {
        expect(Object.keys(item)).toEqual(["questionId", "questionText", "response", "evidence", "interpretation", "remarks"]);
      }
      for (const i of [...d.keyIndicators, ...d.noDataIndicators, ...d.suggestedIndicators]) {
        expect(Object.keys(i)).toEqual(["code", "indicator", "targetMet", "domainSuggested"]);
      }
    }
  });

  it("leaves the original assessment record unchanged", () => {
    const before = JSON.stringify(demo);
    summarise(demo);
    expect(JSON.stringify(demo)).toBe(before);
  });

  it("lists suggested-but-unreviewed indicators even if they are neither key nor No data", () => {
    const d2 = summarise(demo).domains[1];
    expect(d2.suggestedIndicators.map((i) => i.code)).toEqual(["DEMO-06"]);
    expect(d2.keyIndicators.map((i) => i.code)).not.toContain("DEMO-06");
    expect(d2.noDataIndicators.map((i) => i.code)).not.toContain("DEMO-06");
  });
});

