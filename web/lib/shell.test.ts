import { describe, expect, it } from "vitest";
import { DOMAIN_NUMBERS, ILLUSTRATIVE_LABEL, STEPS, parseDomainParam } from "./steps";

describe("step bar", () => {
  it("lists the four steps in order, each with the right destination", () => {
    expect(STEPS).toEqual([
      { label: "Profile", href: "/profile" },
      { label: "Assessment", href: "/assessment/1" },
      { label: "Summary", href: "/summary" },
      { label: "Decision", href: "/decision" },
    ]);
  });
});

describe("domain addresses (/assessment/1 to /assessment/5)", () => {
  it("accepts exactly 1, 2, 3, 4 and 5", () => {
    expect(DOMAIN_NUMBERS).toEqual([1, 2, 3, 4, 5]);
    for (const d of DOMAIN_NUMBERS) expect(parseDomainParam(String(d))).toBe(d);
  });

  it("rejects anything else, including look-alikes of a valid number", () => {
    for (const bad of ["0", "6", "-1", "abc", "", " 1", "1 ", "1.5", "01", "1.0", "1e0", "0x1", "+1", "Infinity"]) {
      expect(parseDomainParam(bad), `"${bad}"`).toBeNull();
    }
  });
});

describe("illustrative label", () => {
  it("uses the wording from the house rules", () => {
    expect(ILLUSTRATIVE_LABEL).toBe("Illustrative, not official MOH data");
  });
});
