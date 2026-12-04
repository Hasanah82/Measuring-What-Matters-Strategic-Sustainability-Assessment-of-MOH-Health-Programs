import { describe, expect, it } from "vitest";
import { AssessmentSchema } from "./assessment";
import { createDemoAssessment, DEMO_BANNER } from "./demo";
import { DOMAINS, RESPONSE_IDS } from "./framework";
import { indicatorsForDomain } from "./domainProgress";

const NOW = new Date("2026-12-04T09:00:00.000Z");
let n = 0;
const demo = createDemoAssessment(NOW, () => `id-${String(++n).padStart(8, "0")}`);
const answers = Object.values(demo.domains).flatMap((d) => Object.values(d.answers));

describe("PeKa Sihat demo (fictional, as approved)", () => {
  it("passes the record's shape check and is marked as demo", () => {
    expect(AssessmentSchema.safeParse(demo).success).toBe(true);
    expect(demo.isDemo).toBe(true);
    expect(DEMO_BANNER).toBe("Demo: made-up PeKa Sihat example. Illustrative, not official MOH data.");
  });

  it("fills the profile, using roles rather than names for the team", () => {
    expect(Object.values(demo.profile).every((v) => v !== "")).toBe(true);
    expect(demo.profile.programmeName).toBe("PeKa Sihat (demo)");
    expect(demo.profile.assessmentTeam).toMatch(/M&E officer.*programme manager.*finance officer.*state programme coordinator/);
  });

  it("has 10 DEMO indicators, all at level PeKa Sihat, at least one per domain", () => {
    expect(demo.indicators.map((i) => i.code)).toEqual(Array.from({ length: 10 }, (_, i) => `DEMO-${String(i + 1).padStart(2, "0")}`));
    expect(demo.indicators.every((i) => i.level === "PeKa Sihat")).toBe(true);
    for (const d of DOMAINS) expect(indicatorsForDomain(demo, d.number).length).toBeGreaterThanOrEqual(1);
  });

  it("uses all four Target met? answers and Not yet chosen; key and non-key; one Pelaporan; one suggested domain", () => {
    expect(new Set(demo.indicators.map((i) => i.targetMet))).toEqual(new Set(["yes", "partly", "no", "no_data", null]));
    expect(new Set(demo.indicators.map((i) => i.keyIndicator))).toEqual(new Set([true, false, null]));
    expect(demo.indicators.filter((i) => i.type === "Pelaporan").map((i) => i.code)).toEqual(["DEMO-08"]);
    expect(demo.indicators.filter((i) => i.domainSuggested).map((i) => i.code)).toEqual(["DEMO-06"]);
  });

  it("uses all five response options and leaves question 5.3 unanswered", () => {
    expect(new Set(answers.map((a) => a.response).filter(Boolean))).toEqual(new Set(RESPONSE_IDS));
    expect(answers.filter((a) => a.response === null)).toHaveLength(1);
    expect(demo.domains["5"].answers["5.3"].response).toBeNull();
    expect(demo.domains["3"].answers["3.3"].response).toBe("not_applicable");
  });

  it("every answered question has evidence, and every domain has challenges and evidence gaps", () => {
    for (const a of answers.filter((x) => x.response !== null)) expect(a.evidence).not.toBe("");
    for (const d of Object.values(demo.domains)) {
      expect(d.challenges).not.toBe("");
      expect(d.evidenceGaps).not.toBe("");
    }
  });

  it("has 3 years of expenditure and outcome data, with text figures exactly as approved", () => {
    expect(demo.expenditure.map((e) => [e.year, e.budgetAllocated, e.actualSpending])).toEqual([
      ["2023", "RM 10,000,000", "RM 9,200,000"],
      ["2024", "RM 10,000,000", "RM 9,600,000"],
      ["2025", "RM 12,000,000", "RM 11,500,000"],
    ]);
    expect(demo.outcomeSource).toMatch(/fictional/);
  });

  it("proposes Improve, with justification, recommendations and next steps by role", () => {
    expect(demo.decision.option).toBe("improve");
    expect(demo.decision.justification).not.toBe("");
    expect(demo.decision.recommendations).toHaveLength(5);
    expect(demo.decision.recommendations[0]).toMatch(/^Establish routine quarterly reporting of follow-up and referral completion after screening.*replacing reliance on ad hoc district reviews\.$/);
    expect(demo.decision.nextSteps).toHaveLength(4);
  });

  it("is clearly fictional: every source says fictional, not conducted or not available", () => {
    for (const i of demo.indicators) expect(i.source).toMatch(/fictional|not conducted|Not yet available/);
    for (const e of demo.expenditure) expect(e.source).toMatch(/fictional/);
  });

  it("each load gets a new assessment id", () => {
    expect(createDemoAssessment(NOW, () => `x-${String(++n).padStart(8, "0")}`).assessmentId).not.toBe(demo.assessmentId);
  });
});
