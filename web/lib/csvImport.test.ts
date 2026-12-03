import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createEmptyAssessment, AssessmentSchema } from "./assessment";
import {
  CSV_MAX_BYTES,
  CSV_MAX_ROWS,
  isPekaSihatLevel,
  normaliseLabel,
  readIndicatorCsv,
  suggestDomain,
} from "./csvImport";

// A made-up file in the GMEC layout (see test-fixtures/README.md). Never the real GMEC file.
const SAMPLE = new Uint8Array(readFileSync(join(__dirname, "..", "test-fixtures", "gmec-sample-made-up.csv")));
const HEAD = "DIMENSI,PERINGKAT,CODE,INDIKATOR/PELAPORAN,FREKUENSI PELAPORAN,JENIS PEMANTAUAN,SASARAN";
const enc = (s: string) => new TextEncoder().encode(s);
let n = 0;
const makeId = () => `id-${++n}`;
const read = (s: string | Uint8Array) => readIndicatorCsv(typeof s === "string" ? enc(s) : s, makeId);
const message = (s: string | Uint8Array) => {
  const r = read(s);
  if (r.ok) throw new Error("expected a failure");
  return r.message;
};

describe("the made-up GMEC sample (BOM, CRLF, trailing commas, comma-only lines, quoted multi-line target)", () => {
  const r = read(SAMPLE);
  if (!r.ok) throw new Error(r.message);

  it("keeps the 7 PeKa Sihat / PeKa B40 rows and leaves out the 5 others; empty lines are not counted", () => {
    expect(r.kept).toBe(7);
    expect(r.leftOut).toBe(5);
    expect(r.indicators.map((i) => i.code)).toEqual(["CTH-01", "CTH-02", "CTH-02", "CTH-04", "CTH-05", "CTH-06", "CTH-07"]);
  });

  it("keeps repeated codes", () => {
    expect(r.indicators.filter((i) => i.code === "CTH-02")).toHaveLength(2);
  });

  it("keeps every value exactly as written (ends trimmed, inner spaces kept)", () => {
    expect(r.indicators[0]).toMatchObject({
      gmecDimension: "1. Kewangan", level: "2. PeKa B40", code: "CTH-01",
      indicator: "Contoh indikator kewangan (rekaan)", frequency: "Suku tahunan", type: "Indikator", target: "3%",
    });
    expect(r.indicators[1]).toMatchObject({ level: "peka  sihat", type: "Indikator", target: "<=5%" });
    expect(r.indicators[2]).toMatchObject({ type: "Pelaporan", target: "≥ 80% skor kepuasan" });
    expect(r.indicators[3].indicator).toBe("Contoh indikator pelanggan dengan “petikan” (rekaan)");
    expect(r.indicators[4].target).toBe("0");
    expect(r.indicators[5].indicator).toBe("Contoh indikator kapasiti,\nbaris kedua (rekaan)");
    expect(r.indicators[5].target).toBe('Sasaran "A": 100%,\ntertakluk kepada "semakan"');
    expect(r.indicators[6].target).toBe("≤ 2 hari");
  });

  it("suggests domains as agreed (marked suggested), and none for Pelanggan, Inovasi & Pembelajaran or unknown", () => {
    expect(r.indicators.map((i) => [i.domain, i.domainSuggested])).toEqual([
      [2, true], // Kewangan
      [3, true], // Operasi Dalaman
      [4, true], // Tatakelola
      [null, false], // Pelanggan
      [null, false], // Inovasi & Pembelajaran
      [3, true], // Kapasiti Organisasi
      [null, false], // unknown dimension
    ]);
  });

  it("leaves the team's fields empty: no automatic judgement", () => {
    for (const i of r.indicators) {
      expect(i).toMatchObject({ achievement: "", period: "", source: "", remarks: "", keyIndicator: null, targetMet: null });
    }
  });

  it("the imported list makes a valid assessment", () => {
    const a = createEmptyAssessment(new Date("2026-12-03T09:00:00.000Z"));
    expect(AssessmentSchema.safeParse({ ...a, indicators: r.indicators }).success).toBe(true);
  });
});

describe("PERINGKAT filter", () => {
  it.each(["2. PeKa B40", "PeKa B40", " peka  sihat ", "PEKA SIHAT", "2.PeKa Sihat", "10 . peka b40"])("keeps %j", (v) => {
    expect(isPekaSihatLevel(v)).toBe(true);
  });
  it.each(["Syarikat", "1. Syarikat", "SPM", "3. SPM", "HSOP", "SPIKPA", "", "PeKa-B40", "PeKaB40", "PeKa Sihat 2"])(
    "leaves out %j",
    (v) => {
      expect(isPekaSihatLevel(v)).toBe(false);
    },
  );
  it("normalises only for matching", () => {
    expect(normaliseLabel("  2.  PeKa   B40 ")).toBe("peka b40");
  });
});

describe("domain suggestions", () => {
  it.each([
    ["Kewangan", 2], ["1. Kewangan", 2], ["KEWANGAN", 2],
    ["Operasi Dalaman", 3], ["2. Operasi  Dalaman", 3],
    ["Tatakelola", 4], ["3. Tatakelola", 4],
    ["Kapasiti Organisasi", 3], ["6. Kapasiti Organisasi", 3],
    ["Pelanggan", null], ["4. Pelanggan", null],
    ["Inovasi & Pembelajaran", null], ["5. Inovasi & Pembelajaran", null],
    ["", null], ["Sesuatu yang lain", null],
  ])("%j suggests %j", (dimension, domain) => {
    expect(suggestDomain(dimension)).toBe(domain);
  });
});

describe("files that are rejected (nothing is imported)", () => {
  const row = (level = "PeKa Sihat", name = "Contoh (rekaan)", type = "Indikator", target = "1%") =>
    `1. Kewangan,${level},CTH-01,${name},Tahunan,${type},${target}`;

  it("too large", () => {
    expect(message(new Uint8Array(CSV_MAX_BYTES + 1))).toMatch(/too large .* limit is 1 MB/);
  });

  it("empty", () => {
    expect(message(new Uint8Array(0))).toBe("This file is empty.");
  });

  it("not UTF-8 (for example a photo or another CSV format)", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0xd8, 0x00, 0x10]);
    expect(message(png)).toMatch(/save it again as "CSV UTF-8/);
    const latin1 = new Uint8Array([...enc(HEAD + "\r\n1. Kewangan,PeKa Sihat,CTH-01,Indikator "), 0xe9, ...enc(",Tahunan,Indikator,1%")]);
    expect(message(latin1)).toMatch(/CSV UTF-8/);
  });

  it("garbled characters already in the text", () => {
    expect(message(`${HEAD}\n${row("PeKa Sihat", "Contoh �")}`)).toMatch(/garbled characters/);
  });

  it("a quoted cell that is never closed", () => {
    expect(message(`${HEAD}\n${row("PeKa Sihat", '"never closed')}`)).toMatch(/^Row 2: a quoted cell is never closed/);
  });

  it.each([
    ["missing heading", "DIMENSI,PERINGKAT,CODE,INDIKATOR/PELAPORAN,FREKUENSI PELAPORAN,JENIS PEMANTAUAN"],
    ["wrong order", "PERINGKAT,DIMENSI,CODE,INDIKATOR/PELAPORAN,FREKUENSI PELAPORAN,JENIS PEMANTAUAN,SASARAN"],
    ["extra heading", `${HEAD},CATATAN`],
    ["title line first", "Senarai indikator (rekaan)"],
    ["empty first line", ",,,,"],
  ])("wrong headings (%s)", (_l, head) => {
    expect(message(`${head}\n${row()}`)).toMatch(/^The first line must be the seven GMEC headings/);
  });

  it("accepts headings with different capitals and spacing", () => {
    expect(read(`dimensi , Peringkat,code,Indikator/Pelaporan,FREKUENSI  PELAPORAN,jenis pemantauan,Sasaran\n${row()}`).ok).toBe(true);
  });

  it(`more than ${CSV_MAX_ROWS} rows with content (comma-only lines are not counted)`, () => {
    const many = Array.from({ length: CSV_MAX_ROWS }, () => row("Syarikat")).join("\n");
    expect(read(`${HEAD}\n${many}\n${row()}\n${",,,,,,\n".repeat(300)}`).ok).toBe(false);
    expect(message(`${HEAD}\n${many}\n${row()}`)).toMatch(/has 501 rows with content\. The limit is 500/);
    expect(read(`${HEAD}\n${many.split("\n").slice(1).join("\n")}\n${row()}\n${",,,,,,\n".repeat(300)}`).ok).toBe(true);
  });

  it("a PeKa Sihat row with no indicator name, naming the row", () => {
    expect(message(`${HEAD}\n${row()}\n${row("2. PeKa B40", "")}`)).toBe(
      "Row 3: the indicator name (INDIKATOR/PELAPORAN) is empty.",
    );
  });

  it("a PeKa Sihat row with an invalid monitoring type, naming the row and value", () => {
    expect(message(`${HEAD}\n${row()}\n${row("PeKa Sihat", "Contoh", "Laporan")}`)).toBe(
      'Row 3: JENIS PEMANTAUAN must be "Indikator" or "Pelaporan" (found: "Laporan").',
    );
    expect(message(`${HEAD}\n${row("PeKa Sihat", "Contoh", "")}`)).toMatch(/found: nothing/);
  });

  it("row numbers match the spreadsheet even after a multi-line cell", () => {
    expect(message(`${HEAD}\n${row("PeKa Sihat", '"two\nlines"')}\n${row("PeKa Sihat", "")}`)).toMatch(/^Row 3:/);
  });

  it("a value longer than the limit is rejected with row and column, never shortened", () => {
    expect(message(`${HEAD}\n${row("PeKa Sihat", "Contoh", "Indikator", "x".repeat(501))}`)).toBe(
      "Row 2: SASARAN is too long (501 characters; the limit is 500). Nothing has been shortened. Please shorten it in the file and import again.",
    );
  });

  it("a value after the seventh column in a kept row", () => {
    expect(message(`${HEAD}\n${row()},extra`)).toMatch(/^Row 2: there is a value after the seventh column/);
  });

  it("no PeKa Sihat rows", () => {
    expect(message(`${HEAD}\n${row("Syarikat")}\n${row("SPM")}\n,,,,`)).toBe(
      'No PeKa Sihat rows were found. Only rows whose PERINGKAT is "PeKa Sihat" or "PeKa B40" are imported (2 rows for other levels were left out).',
    );
  });

  it("left-out rows are not checked further (a bad type on a Syarikat row is fine)", () => {
    const r = read(`${HEAD}\n${row("Syarikat", "", "Laporan", "x".repeat(900))}\n${row()}`);
    expect(r.ok && r.kept === 1 && r.leftOut === 1).toBe(true);
  });

  it("formula-looking cells stay plain text", () => {
    const r = read(`${HEAD}\n${row("PeKa Sihat", "=SUM(A1:A2)", "Indikator", "=1+1")}`);
    expect(r.ok && r.indicators[0].indicator === "=SUM(A1:A2)" && r.indicators[0].target === "=1+1").toBe(true);
  });
});
