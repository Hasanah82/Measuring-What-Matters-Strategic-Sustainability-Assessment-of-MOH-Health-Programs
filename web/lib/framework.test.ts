import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DOMAINS, RESPONSE_OPTIONS } from "./framework";

// BRIEF.md is the source of truth (it overrides the other documents).
const brief = readFileSync(join(__dirname, "..", "..", "BRIEF.md"), "utf8");

describe("assessment framework matches BRIEF.md word for word", () => {
  it("has five domains with three questions each", () => {
    expect(DOMAINS.map((d) => d.number)).toEqual([1, 2, 3, 4, 5]);
    for (const d of DOMAINS) expect(d.questions).toHaveLength(3);
  });

  it("uses the exact domain headings", () => {
    for (const d of DOMAINS) {
      expect(brief).toContain(`### Domain ${d.number}: ${d.name}\n`);
    }
  });

  it("uses the exact questions, in order, under the right domain", () => {
    for (const d of DOMAINS) {
      const section = brief.split(`### Domain ${d.number}: ${d.name}\n`)[1].split("###")[0];
      const lines = section.split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
      expect(lines).toEqual(d.questions.map((q) => q.text));
    }
  });

  it("uses the exact five response options", () => {
    const section = brief.split("### Response Options\n")[1].split("\n\n")[0];
    const lines = section.split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
    expect(lines).toEqual(RESPONSE_OPTIONS.map((o) => o.label));
  });
});
