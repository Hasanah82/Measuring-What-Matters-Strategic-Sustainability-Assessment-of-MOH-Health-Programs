import { describe, expect, it } from "vitest";
import { createEmptyAssessment } from "./assessment";
import { listUnsavedChanges, unsavedAsText } from "./unsaved";

const NOW = new Date("2026-12-03T09:00:00.000Z");

describe("list of unsaved changes", () => {
  it("lists only the fields that changed, with their on-screen names and exact values", () => {
    const saved = createEmptyAssessment(NOW);
    const now = structuredClone(saved);
    now.profile.programmeName = "PeKa Sihat";
    now.profile.objectives = "Target 95-110%";
    now.saveId = "different"; // bookkeeping, not shown
    expect(listUnsavedChanges(saved, now)).toEqual([
      { label: "Programme name", value: "PeKa Sihat" },
      { label: "Objectives", value: "Target 95-110%" },
    ]);
  });

  it("shows a cleared field as (blank)", () => {
    const saved = createEmptyAssessment(NOW);
    saved.profile.periodCovered = "2024 to 2025";
    const now = structuredClone(saved);
    now.profile.periodCovered = "";
    expect(listUnsavedChanges(saved, now)).toEqual([{ label: "Period covered", value: "(blank)" }]);
  });

  it("makes plain text for copying", () => {
    expect(unsavedAsText([{ label: "Programme name", value: "PeKa Sihat" }])).toBe("Programme name:\nPeKa Sihat");
  });
});
