import { describe, expect, it } from "vitest";
import { AssessmentSchema, createEmptyAssessment } from "./assessment";
import { newExpenditure, newIndicator, setIndicatorDomain } from "./existingData";
import { listUnsavedChanges } from "./unsaved";

const NOW = new Date("2026-12-03T09:00:00.000Z");

describe("new rows", () => {
  it("a new indicator has every text blank (Level too) and every choice not yet chosen", () => {
    const i = newIndicator("i1");
    expect(i.level).toBe("");
    expect(i.target).toBe("");
    expect([i.type, i.domain, i.keyIndicator, i.targetMet]).toEqual([null, null, null, null]);
    expect(i.domainSuggested).toBe(false);
  });

  it("a new expenditure row is blank", () => {
    expect(Object.values(newExpenditure("e1")).filter((v) => v !== "e1")).toEqual(["", "", "", "", "", "", ""]);
  });

  it("records with added rows are valid", () => {
    const a = createEmptyAssessment(NOW);
    a.indicators.push(newIndicator("i1"), newIndicator("i2"));
    a.expenditure.push(newExpenditure("e1"));
    expect(AssessmentSchema.safeParse(a).success).toBe(true);
  });
});

describe("figures are kept exactly as typed; nothing is added up", () => {
  it("keeps targets, achievements and money as text, through save and load", () => {
    const a = createEmptyAssessment(NOW);
    a.indicators.push({ ...newIndicator("i1"), target: "95-110%", achievement: "102.5%", code: "DEMO-01" });
    a.expenditure.push({ ...newExpenditure("e1"), year: "2024/2025", budgetAllocated: "RM 1,200,000", actualSpending: "RM 980,000.50", opex: "0", capex: "" });
    const back = AssessmentSchema.parse(JSON.parse(JSON.stringify(a)));
    expect(back.indicators[0]).toMatchObject({ target: "95-110%", achievement: "102.5%" });
    expect(back.expenditure[0]).toMatchObject({ year: "2024/2025", budgetAllocated: "RM 1,200,000", actualSpending: "RM 980,000.50", opex: "0", capex: "" });
  });

  it("the record has no place for totals, percentages or differences", () => {
    const row = Object.keys(newExpenditure("e1")).join(" ");
    expect(row).not.toMatch(/total|percent|difference|utilisation|ratio/i);
  });
});

describe("sustainability domain", () => {
  it("choosing a domain by hand clears the 'suggested' mark", () => {
    const i = { ...newIndicator("i1"), domain: 2 as const, domainSuggested: true };
    setIndicatorDomain(i, 3);
    expect(i).toMatchObject({ domain: 3, domainSuggested: false });
    setIndicatorDomain(i, null);
    expect(i).toMatchObject({ domain: null, domainSuggested: false });
  });
});

describe("unsaved-changes list names rows clearly", () => {
  it("names changed, new and removed rows", () => {
    const saved = createEmptyAssessment(NOW);
    saved.indicators.push({ ...newIndicator("i1"), code: "DEMO-01" }, { ...newIndicator("i2"), code: "DEMO-02" });
    saved.expenditure.push({ ...newExpenditure("e1"), year: "2024" });
    const now = structuredClone(saved);
    now.indicators[0].target = "95-110%";
    now.indicators[0].targetMet = "no_data";
    now.indicators[0].domain = 2;
    now.indicators.splice(1, 1);
    now.indicators.push({ ...newIndicator("i3") });
    now.expenditure[0].budgetAllocated = "RM 1,200,000";
    now.outcomeEvidence = "Made-up outcome evidence";
    expect(listUnsavedChanges(saved, now)).toEqual([
      { label: "Outcome data: available outcome evidence", value: "Made-up outcome evidence" },
      { label: "Indicator DEMO-01: Target", value: "95-110%" },
      { label: "Indicator DEMO-01: Sustainability domain", value: "Financial Sustainability" },
      { label: "Indicator DEMO-01: Target met?", value: "No data" },
      { label: "Indicator 2 (new)", value: "(added, nothing entered yet)" },
      { label: "Indicator DEMO-02", value: "(removed)" },
      { label: "Expenditure 2024: Budget allocated", value: "RM 1,200,000" },
    ]);
  });
});

describe("unsaved-changes list: new rows", () => {
  it("lists an explicitly chosen 'No' for Key indicator on a new row", () => {
    const saved = createEmptyAssessment(NOW);
    const now = structuredClone(saved);
    now.indicators.push({ ...newIndicator("i1"), keyIndicator: false });
    expect(listUnsavedChanges(saved, now)).toEqual([{ label: "Indicator 1 (new): Key indicator", value: "No" }]);
  });

  it("never misses a new row that shares a code or period with another", () => {
    const saved = createEmptyAssessment(NOW);
    saved.indicators.push({ ...newIndicator("i1"), code: "DEMO-01" });
    saved.expenditure.push({ ...newExpenditure("e1"), year: "2024" });
    const now = structuredClone(saved);
    now.indicators[0].target = "95-110%"; // changed existing DEMO-01
    now.indicators.push({ ...newIndicator("i2"), code: "DEMO-01" }); // new row, same code, nothing else
    now.indicators.push({ ...newIndicator("i3"), code: "DEMO-01" }); // and another
    now.expenditure.push({ ...newExpenditure("e2"), year: "2024" }); // new row, same period
    const items = listUnsavedChanges(saved, now);
    expect(items.filter((i) => i.label === "Indicator DEMO-01 (new): Code")).toHaveLength(2);
    expect(items).toContainEqual({ label: "Indicator DEMO-01: Target", value: "95-110%" });
    expect(items).toContainEqual({ label: "Expenditure 2024 (new): Financial year / Reporting period", value: "2024" });
  });

  it("a new row with nothing entered is still listed", () => {
    const saved = createEmptyAssessment(NOW);
    const now = structuredClone(saved);
    now.indicators.push(newIndicator("i1"), newIndicator("i2"));
    expect(listUnsavedChanges(saved, now)).toEqual([
      { label: "Indicator 1 (new)", value: "(added, nothing entered yet)" },
      { label: "Indicator 2 (new)", value: "(added, nothing entered yet)" },
    ]);
  });
});
