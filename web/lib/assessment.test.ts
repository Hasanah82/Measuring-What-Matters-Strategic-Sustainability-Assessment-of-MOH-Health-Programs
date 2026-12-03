import { describe, expect, it } from "vitest";
import { AssessmentSchema, SCHEMA_VERSION, createEmptyAssessment, isCalendarDate, type Assessment } from "./assessment";

const NOW = new Date("2026-12-03T09:00:00.000Z");

function withOneIndicatorAndYear(): Assessment {
  const a = createEmptyAssessment(NOW);
  a.profile.programmeName = "PeKa Sihat";
  a.indicators.push({
    id: "i1", code: "DEMO-01", indicator: "Made-up indicator", level: "PeKa Sihat",
    gmecDimension: "1. Kewangan", type: "Indikator", frequency: "Suku tahunan",
    target: "95-110%", achievement: "0", period: "2025", source: "", remarks: "",
    domain: 2, domainSuggested: false, keyIndicator: true, targetMet: "no_data",
  });
  a.expenditure.push({
    id: "e1", year: "2025", budgetAllocated: "RM 1,200,000", actualSpending: "RM 0",
    opex: "", capex: "n/a", source: "Made-up", remarks: "",
  });
  return a;
}

describe("a new, empty assessment", () => {
  const a = createEmptyAssessment(NOW);

  it("is a valid record with the current version", () => {
    expect(AssessmentSchema.safeParse(a).success).toBe(true);
    expect(a.version).toBe(SCHEMA_VERSION);
  });

  it("has every question unanswered (no default judgement)", () => {
    for (const domain of Object.values(a.domains)) {
      for (const answer of Object.values(domain.answers)) {
        expect(answer.response).toBeNull();
      }
    }
    expect(Object.keys(a.domains)).toEqual(["1", "2", "3", "4", "5"]);
  });

  it("has no decision chosen and no indicators or expenditure", () => {
    expect(a.decision.option).toBeNull();
    expect(a.indicators).toEqual([]);
    expect(a.expenditure).toEqual([]);
  });

  it("contains no score, total, average, rating or ranking field anywhere", () => {
    const keys = JSON.stringify(a).match(/"[A-Za-z]+":/g) ?? [];
    for (const k of keys) {
      expect(k.toLowerCase()).not.toMatch(/score|total|average|rating|rank|weight|percent/);
    }
  });
});

describe("text figures are kept exactly as typed", () => {
  it("keeps targets, money, zero and blank exactly", () => {
    const a = withOneIndicatorAndYear();
    const back = AssessmentSchema.parse(JSON.parse(JSON.stringify(a)));
    expect(back.indicators[0].target).toBe("95-110%");
    expect(back.indicators[0].achievement).toBe("0"); // zero stays zero
    expect(back.indicators[0].source).toBe(""); // blank stays blank
    expect(back.expenditure[0].budgetAllocated).toBe("RM 1,200,000");
    expect(back.expenditure[0].actualSpending).toBe("RM 0");
    expect(back.expenditure[0].opex).toBe("");
    expect(back.expenditure[0].capex).toBe("n/a");
    expect(back).toEqual(a);
  });

  it("rejects a figure saved as a number instead of text", () => {
    const a = withOneIndicatorAndYear() as unknown as { expenditure: { budgetAllocated: unknown }[] };
    a.expenditure[0].budgetAllocated = 1200000;
    expect(AssessmentSchema.safeParse(a).success).toBe(false);
  });
});

describe("choices accept only their listed values, or empty (not yet chosen)", () => {
  it("accepts null for Target met?, domain, key indicator and type", () => {
    const a = withOneIndicatorAndYear();
    Object.assign(a.indicators[0], { targetMet: null, domain: null, keyIndicator: null, type: null });
    expect(AssessmentSchema.safeParse(a).success).toBe(true);
  });

  it.each([
    ["targetMet", "maybe"],
    ["targetMet", ""],
    ["domain", 6],
    ["domain", 0],
    ["domain", "1"],
    ["type", "Other"],
  ])("rejects %s = %j", (field, value) => {
    const a = withOneIndicatorAndYear() as unknown as { indicators: Record<string, unknown>[] };
    a.indicators[0][field] = value;
    expect(AssessmentSchema.safeParse(a).success).toBe(false);
  });

  it("rejects an unknown response option, and accepts Not applicable only as a real answer", () => {
    const a = createEmptyAssessment(NOW) as unknown as { domains: Record<string, { answers: Record<string, { response: unknown }> }> };
    a.domains["1"].answers["1.1"].response = "not_applicable";
    expect(AssessmentSchema.safeParse(a).success).toBe(true);
    a.domains["1"].answers["1.1"].response = "good";
    expect(AssessmentSchema.safeParse(a).success).toBe(false);
  });
});

describe("identity", () => {
  it("gives every new assessment its own assessment id and save id", () => {
    const a = createEmptyAssessment(NOW);
    const b = createEmptyAssessment(NOW);
    expect(a.assessmentId).not.toBe(b.assessmentId);
    expect(a.saveId).not.toBe(b.saveId);
    expect(a.assessmentId).not.toBe(a.saveId);
  });
});

describe("dates and timestamps", () => {
  it.each(["", "2026-12-03", "2024-02-29"])("accepts the assessment date %j", (d) => {
    const a = createEmptyAssessment(NOW);
    a.profile.assessmentDate = d;
    expect(AssessmentSchema.safeParse(a).success).toBe(true);
  });

  it.each(["2026-02-30", "2025-02-29", "2026-13-01", "03/12/2026", "2026-12-3", "yesterday"])(
    "rejects the assessment date %j",
    (d) => {
      const a = createEmptyAssessment(NOW);
      a.profile.assessmentDate = d;
      expect(AssessmentSchema.safeParse(a).success).toBe(false);
    },
  );

  it("checks real calendar dates", () => {
    expect(isCalendarDate("2024-02-29")).toBe(true);
    expect(isCalendarDate("2023-02-29")).toBe(false);
  });

  it.each(["not a date", "2026-12-03", ""])("rejects the saved timestamp %j", (t) => {
    const a = createEmptyAssessment(NOW) as unknown as Record<string, unknown>;
    a.lastSavedAt = t;
    expect(AssessmentSchema.safeParse(a).success).toBe(false);
  });
});

describe("damaged or different records are caught, never guessed", () => {
  it("rejects a record with a missing field", () => {
    const a = createEmptyAssessment(NOW) as unknown as { profile: Record<string, unknown> };
    delete a.profile.programmeName;
    expect(AssessmentSchema.safeParse(a).success).toBe(false);
  });

  it("rejects an unknown extra field (for example a score)", () => {
    const a = createEmptyAssessment(NOW) as unknown as Record<string, unknown>;
    a.score = 80;
    expect(AssessmentSchema.safeParse(a).success).toBe(false);
  });

  it("rejects another schema version", () => {
    const a = createEmptyAssessment(NOW) as unknown as Record<string, unknown>;
    a.version = SCHEMA_VERSION + 1;
    expect(AssessmentSchema.safeParse(a).success).toBe(false);
  });

  it("rejects a question that is missing from a domain", () => {
    const a = createEmptyAssessment(NOW) as unknown as { domains: Record<string, { answers: Record<string, unknown> }> };
    delete a.domains["3"].answers["3.2"];
    expect(AssessmentSchema.safeParse(a).success).toBe(false);
  });
});
