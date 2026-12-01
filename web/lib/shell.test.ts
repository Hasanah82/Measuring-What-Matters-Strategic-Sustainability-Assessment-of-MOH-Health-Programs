import { describe, expect, it } from "vitest";
import { STEPS } from "./steps";

describe("step bar", () => {
  it("lists the four steps in order", () => {
    expect(STEPS.map((s) => s.label)).toEqual([
      "Profile",
      "Assessment",
      "Summary",
      "Decision",
    ]);
  });
});
