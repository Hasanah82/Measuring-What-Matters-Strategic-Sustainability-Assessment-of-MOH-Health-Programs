import { describe, expect, it } from "vitest";
import { AssessmentSchema, SCHEMA_VERSION } from "./assessment";
import { createDemoAssessment } from "./demo";
import { BROWSER_STORAGE_MAX_CHARS, DRAFT_MAX_BYTES, backupFileName, draftFileName, draftFileText, draftSizeProblem, fileSafeName, makeDraftFile, readDraftFile } from "./draftFile";
import { newIndicator, newExpenditure } from "./existingData";

const NOW = new Date(2026, 11, 4, 16, 45); // local time 4 Dec 2026, 16:45
let n = 0;
const makeId = () => `id-${String(++n).padStart(8, "0")}`;
const enc = (s: string) => new TextEncoder().encode(s);
const demo = createDemoAssessment(new Date("2026-12-04T09:00:00.000Z"), makeId);
const message = (bytes: Uint8Array) => {
  const r = readDraftFile(bytes);
  if (r.ok) throw new Error("expected a failure");
  return r.message;
};

describe("file names", () => {
  it("uses the programme name made safe, then the local download date and time", () => {
    expect(draftFileName("PeKa Sihat", NOW)).toBe("MWM-draft-PeKa-Sihat-2026-12-04-1645.json");
    expect(draftFileName("PeKa Sihat (demo)", NOW)).toBe("MWM-draft-PeKa-Sihat-demo-2026-12-04-1645.json");
  });

  it.each([
    ["a/b\\\\c:d*e?f\"g<h>i|j", "a-b-c-d-e-f-g-h-i-j"],
    ["  Program  é ñ  ", "Program-e-n"],
    ["", "assessment"],
    ["???", "assessment"],
    ["x".repeat(80), "x".repeat(60)],
  ])("makes %j safe as %j", (input, expected) => {
    expect(fileSafeName(input)).toBe(expected);
  });

  it("names a backup of unreadable saved data", () => {
    expect(backupFileName(NOW)).toBe("MWM-saved-data-backup-2026-12-04-1645.txt");
  });
});

describe("main path: download then open restores everything exactly", () => {
  it("the demo goes out and comes back identical, including indicators and expenditure", () => {
    const r = readDraftFile(enc(draftFileText(demo)));
    if (!r.ok) throw new Error(r.message);
    expect(r.record).toEqual(demo);
    expect(r.record.indicators[5].target).toBe("≥ 90%");
    expect(r.record.expenditure[2].actualSpending).toBe("RM 11,500,000");
  });

  it("accepts a file with Excel/Windows' BOM mark", () => {
    expect(readDraftFile(enc("﻿" + draftFileText(demo))).ok).toBe(true);
  });
});

describe("files that are rejected (the current work is untouched)", () => {
  it("too large", () => {
    expect(message(new Uint8Array(DRAFT_MAX_BYTES + 1))).toMatch(/too large \(17 MB\)\. A draft file is at most 16 MB\./);
  });

  it("empty", () => {
    expect(message(new Uint8Array(0))).toBe("This file is empty.");
  });

  it("a photo (not readable text)", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0xd8, 0x00, 0x10]);
    expect(message(png)).toMatch(/not a Measuring What Matters draft file.*not readable text/);
  });

  it.each(["not json at all", "{broken", "<script>alert(1)</script>"])("not JSON: %j", (text) => {
    expect(message(enc(text))).toMatch(/not in the draft file format \(JSON\)/);
  });

  it.each(["[1,2]", "42", "null", '"text"', "{}", '{"profile":{}}'])("JSON that is not a draft: %s", (text) => {
    expect(message(enc(text))).toBe("This file is not a Measuring What Matters draft file.");
  });

  it("a newer version", () => {
    expect(message(enc(JSON.stringify({ ...demo, version: SCHEMA_VERSION + 1 })))).toMatch(/newer version of the app/);
  });

  it("an older or unknown version", () => {
    expect(message(enc(JSON.stringify({ ...demo, version: 0 })))).toMatch(/format this version of the app cannot open \(format 0\)/);
  });

  it.each([
    ["a missing field", (d: Record<string, unknown>) => delete d.profile],
    ["an extra field (for example a score)", (d: Record<string, unknown>) => (d.score = 80)],
    ["a wrong value", (d: Record<string, unknown>) => (d.isDemo = "yes")],
    ["a figure saved as a number", (d: Record<string, unknown>) => ((d.expenditure as Record<string, unknown>[])[0].budgetAllocated = 1000000)],
  ])("wrong shape: %s", (_label, change) => {
    const d = structuredClone(demo) as unknown as Record<string, unknown>;
    change(d);
    expect(message(enc(JSON.stringify(d)))).toMatch(/damaged or incomplete/);
  });

  it("is data only: script-like text inside values stays plain text", () => {
    const d = structuredClone(demo);
    d.profile.objectives = "<img src=x onerror=alert(1)>";
    const r = readDraftFile(enc(draftFileText(d)));
    expect(r.ok && r.record.profile.objectives).toBe("<img src=x onerror=alert(1)>");
  });
});

describe("the file is a valid record", () => {
  it("the downloaded text is exactly the record, as compact JSON", () => {
    expect(draftFileText(demo)).toBe(JSON.stringify(demo));
    expect(AssessmentSchema.safeParse(JSON.parse(draftFileText(demo))).success).toBe(true);
  });
});

describe("one size policy for download and open (Ticket 10 must-fix 2)", () => {
  it("the 16 MB limit is above the largest file a browser-stored assessment can make", () => {
    // At most ~5.2 million characters in browser storage, at most 3 bytes each in the file.
    expect(BROWSER_STORAGE_MAX_CHARS * 3).toBeLessThan(DRAFT_MAX_BYTES);
  });

  it("a very large assessment downloads and reopens exactly (round trip)", () => {
    const big = structuredClone(demo);
    const long = (n: number) => "Panjang ≥ teks “contoh” é ".repeat(Math.ceil(n / 26)).slice(0, n);
    big.indicators = Array.from({ length: 1000 }, (_, i) => ({
      ...newIndicator(`big-ind-${i}`),
      code: `BIG-${i}`,
      indicator: long(400),
      target: long(100),
      achievement: long(100),
      remarks: long(1000),
      level: "PeKa Sihat",
      domain: ((i % 5) + 1) as 1 | 2 | 3 | 4 | 5,
    }));
    big.expenditure = Array.from({ length: 100 }, (_, i) => ({ ...newExpenditure(`big-exp-${i}`), year: `${2000 + i}`, remarks: long(500) }));
    for (const d of Object.values(big.domains)) {
      for (const a of Object.values(d.answers)) Object.assign(a, { evidence: long(10000), interpretation: long(5000), remarks: long(2000) });
      d.challenges = long(5000);
      d.evidenceGaps = long(5000);
    }
    big.decision.recommendations = Array.from({ length: 50 }, () => long(1000));
    expect(AssessmentSchema.safeParse(big).success).toBe(true);
    const made = makeDraftFile(big);
    if (!made.ok) throw new Error(made.message);
    expect(made.bytes).toBeLessThan(DRAFT_MAX_BYTES);
    expect(made.text.length).toBeLessThan(BROWSER_STORAGE_MAX_CHARS); // it also fits in browser storage
    const back = readDraftFile(new TextEncoder().encode(made.text));
    if (!back.ok) throw new Error(back.message);
    expect(back.record).toEqual(big);
  });

  it("a file that would be too large to reopen is refused, never shortened", () => {
    const huge = structuredClone(demo);
    huge.indicators = Array.from({ length: 900 }, (_, i) => ({ ...newIndicator(`h-${i}`), indicator: "é".repeat(20000) }));
    const made = makeDraftFile(huge);
    expect(made.ok).toBe(false);
    expect(!made.ok && made.message).toMatch(/too large to save as a draft file .*limit is 16 MB.*No file was made and nothing was shortened/);
  });

  it("the size is checked before reading a chosen file", () => {
    expect(draftSizeProblem(DRAFT_MAX_BYTES)).toBeNull();
    expect(draftSizeProblem(DRAFT_MAX_BYTES + 1)).toMatch(/at most 16 MB/);
  });
});
