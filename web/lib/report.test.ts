import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createEmptyAssessment } from "./assessment";
import { createDemoAssessment } from "./demo";
import { newIndicator } from "./existingData";
import { REPORT_FOOTER, REPORT_TITLE, indicatorsByDomain, keyIndicators, reportPrintBlock } from "./report";

const NOW = new Date("2026-12-04T09:00:00.000Z");
let n = 0;
const makeId = () => `id-${String(++n).padStart(8, "0")}`;

describe("report helpers (read-only, no calculations)", () => {
  it("uses the approved title and footer wording", () => {
    expect(REPORT_TITLE).toBe("Measuring What Matters: Sustainability Assessment Report");
    expect(REPORT_FOOTER).toBe(
      "Proposed recommendation, not an authorised decision. Illustrative, not official MOH data. Handle according to MOH document rules.",
    );
  });

  it("groups every indicator for the Annex: domains 1-5 in order, then not linked; nothing lost", () => {
    const demo = createDemoAssessment(NOW, makeId);
    demo.indicators.push({ ...newIndicator("loose"), code: "LOOSE-1" });
    const groups = indicatorsByDomain(demo);
    expect(groups.map((g) => g.domain)).toEqual([1, 2, 3, 4, 5, null]);
    expect(groups.map((g) => g.indicators.map((i) => i.code))).toEqual([
      ["DEMO-03", "DEMO-04"],
      ["DEMO-05", "DEMO-06"],
      ["DEMO-01", "DEMO-07"],
      ["DEMO-08", "DEMO-09"],
      ["DEMO-02", "DEMO-10"],
      ["LOOSE-1"],
    ]);
    expect(groups.flatMap((g) => g.indicators)).toHaveLength(demo.indicators.length);
  });

  it("keeps values exactly as entered (the helpers copy nothing and change nothing)", () => {
    const demo = createDemoAssessment(NOW, makeId);
    const before = JSON.stringify(demo);
    const g = indicatorsByDomain(demo);
    keyIndicators(demo);
    expect(JSON.stringify(demo)).toBe(before);
    expect(g[0].indicators[0]).toBe(demo.indicators[2]);
  });

  it("lists key indicators only, in list order", () => {
    expect(keyIndicators(createDemoAssessment(NOW, makeId)).map((i) => i.code)).toEqual(["DEMO-01", "DEMO-03", "DEMO-04", "DEMO-05", "DEMO-10"]);
    expect(keyIndicators(createEmptyAssessment(NOW, makeId))).toEqual([]);
  });
});

describe("printed footer", () => {
  it("the footer printed on every page (globals.css) is exactly the approved wording", () => {
    const css = readFileSync(join(__dirname, "..", "app", "globals.css"), "utf8");
    expect(css).toContain(`content: "${REPORT_FOOTER}";`);
    expect(css).toMatch(/@page\s*{[^}]*size: A4 portrait;/);
  });
});

describe("printing only saved, non-conflicting data (Ticket 9 must-fix)", () => {
  it("allows printing only when everything on screen is saved and there is no conflict", () => {
    expect(reportPrintBlock("ready", false)).toBeNull();
    expect(reportPrintBlock("ready", true)).toBe("unsaved");
    expect(reportPrintBlock("conflict", false)).toBe("conflict");
    expect(reportPrintBlock("conflict", true)).toBe("conflict");
  });
});

