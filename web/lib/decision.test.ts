import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AssessmentSchema, createEmptyAssessment } from "./assessment";
import { summarise } from "./summary";
import { DECISION_OPTIONS, evidenceGapReminder, newNextStep, PROPOSED_NOTE } from "./decision";
import { createDemoAssessment } from "./demo";
import { listUnsavedChanges } from "./unsaved";

const NOW = new Date("2026-12-04T09:00:00.000Z");
let n = 0;
const makeId = () => `id-${String(++n).padStart(8, "0")}`;

describe("decision options (working descriptions, as approved)", () => {
  it("are the five options from BRIEF.md, in order, with the approved wording", () => {
    expect(DECISION_OPTIONS.map((o) => [o.label, o.description])).toEqual([
      ["Continue", "Maintain the programme's current design and delivery."],
      ["Improve", "Maintain the programme with targeted improvements to address identified findings."],
      ["Redesign", "Make substantial changes to the programme's design or delivery model."],
      ["Scale", "Expand the programme's reach, coverage or implementation."],
      ["Stop", "Discontinue the programme or plan its phase-out."],
    ]);
    expect(PROPOSED_NOTE).toBe(
      "This is a proposed recommendation. It does not replace professional judgement or authorised management decisions.",
    );
  });

  it("match the options the saved record accepts", () => {
    const a = createEmptyAssessment(NOW, makeId);
    for (const o of DECISION_OPTIONS) {
      a.decision.option = o.id;
      expect(AssessmentSchema.safeParse(a).success).toBe(true);
    }
  });
});

describe("the app never chooses or fills in a decision", () => {
  it("a new assessment has no option, no justification, no recommendations and no next steps", () => {
    expect(createEmptyAssessment(NOW, makeId).decision).toEqual({ option: null, justification: "", recommendations: [], nextSteps: [] });
  });

  it("the decision code has no rule that derives an option from the findings", () => {
    const code = readFileSync(join(__dirname, "decision.ts"), "utf8");
    expect(code).not.toMatch(/\.option\s*=/);
    expect(code).not.toMatch(/recommendations\s*=|nextSteps\s*=/);
  });
});

describe("evidence-gap reminder (per domain only)", () => {
  it("counts Insufficient evidence questions, No data indicators and unanswered questions per domain, for the demo", () => {
    const r = evidenceGapReminder(createDemoAssessment(NOW, makeId));
    expect(r.map((d) => [d.domain, d.insufficientEvidenceQuestions, d.noDataIndicators, d.unansweredQuestions])).toEqual([
      [1, 1, 0, 0],
      [2, 1, 0, 0],
      [3, 0, 0, 0],
      [4, 0, 0, 0],
      [5, 1, 2, 1],
    ]);
  });

  it("has no strengths, concerns, totals or verdict fields", () => {
    const keys = Object.keys(evidenceGapReminder(createEmptyAssessment(NOW, makeId))[0]).sort();
    expect(keys).toEqual(["domain", "insufficientEvidenceQuestions", "name", "noDataIndicators", "unansweredQuestions"]);
  });

  it("an empty assessment: 3 unanswered per domain, no gaps", () => {
    for (const d of evidenceGapReminder(createEmptyAssessment(NOW, makeId))) {
      expect([d.insufficientEvidenceQuestions, d.noDataIndicators, d.unansweredQuestions]).toEqual([0, 0, 3]);
    }
  });
});

describe("unsaved-changes names for the decision", () => {
  it("names the option, justification, recommendations and next steps", () => {
    const saved = createEmptyAssessment(NOW, makeId);
    saved.decision.recommendations = ["First (made-up)", "Second (made-up)"];
    const now = structuredClone(saved);
    now.decision.option = "improve";
    now.decision.justification = "Made-up justification";
    now.decision.recommendations[0] = "First, edited";
    now.decision.recommendations.pop();
    now.decision.nextSteps.push({ ...newNextStep("s1"), action: "Made-up action", responsible: "M&E officer" });
    expect(listUnsavedChanges(saved, now)).toEqual([
      { label: "Decision: Proposed option", value: "Improve" },
      { label: "Decision: Justification", value: "Made-up justification" },
      { label: "Recommendation 1 (numbered by position)", value: "First, edited" },
      { label: "Recommendation 2 (numbered by position)", value: "(removed)" },
      { label: "Next step 1 (new): Action", value: "Made-up action" },
      { label: "Next step 1 (new): Responsible (role or designation)", value: "M&E officer" },
    ]);
  });
});

describe("Ticket 11: changing findings never changes the decision (behaviour)", () => {
  it("editing answers, indicators and notes leaves the option, justification, recommendations and next steps exactly as they were", () => {
    const a = createDemoAssessment(NOW, makeId);
    const decisionBefore = JSON.stringify(a.decision);
    // Change the findings in many ways, as a team might.
    for (const d of Object.values(a.domains)) {
      for (const ans of Object.values(d.answers)) ans.response = "not_supported";
      d.evidenceGaps = "Everything changed";
    }
    for (const i of a.indicators) i.targetMet = "no";
    // Everything that reads the findings runs, and nothing writes to the decision.
    summarise(a);
    evidenceGapReminder(a);
    expect(JSON.stringify(a.decision)).toBe(decisionBefore);
  });
});

